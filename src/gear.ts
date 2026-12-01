import { P } from './config';
import { MAX_LEVEL, recalcStats } from './progress';
import { COIN_LIFE, fallDrop } from './economy';
import { game, logMsg, player } from './state';
import { pressed } from './input';
import type { Floor, Mob } from './types';

/* ============================================================
 * Equipment: a weapon and an armor piece, one equipped per slot,
 * plus a small bag of spares.
 *
 * An upgrade goes straight on and the piece it replaces goes in the
 * bag; a lesser piece goes in the bag too, while there is room. Each
 * piece keeps its own name and level, and the Esc menu swaps a spare
 * back on (see wear). Gear is scaled to the level it is found or
 * bought at, so a bow picked up in the Craggy Mountains is worth more
 * than one bought on the Beach.
 * ============================================================ */

export type GearKind = 'weapon' | 'armor';

export interface GearItem {
  kind: GearKind;
  /** The name shown in the menu, e.g. "Yew Bow". */
  name: string;
  /** The level it was made for; everything about it scales off this. */
  lvl: number;
}

/** The names each slot wears, one per 5 levels of the area it comes from. */
const NAMES: Record<GearKind, string[]> = {
  weapon: ['Short Bow', 'Long Bow', 'Composite Bow', 'Yew Bow', 'Hunter Bow', 'War Bow', 'Ranger Bow', 'Longbow'],
  armor: ['Leather Armor', 'Hide Armor', 'Studded Armor', 'Chainmail', 'Scale Armor', 'Brigandine', 'Plate Armor'],
};

/** Make a piece of gear for the given level: the tier is picked by level,
 *  so every piece of a tier is identical (no random rolls to compare). */
export function gearFor(kind: GearKind, lvl: number): GearItem {
  const t = Math.max(0, Math.min(NAMES[kind].length - 1, Math.floor((lvl - 1) / 5)));
  return { kind, name: NAMES[kind][t], lvl: Math.max(1, Math.round(lvl)) };
}

/** A weapon's watt: its attack stat, 10 at Lv.1 scaling exponentially to 100 at
 *  Lv.100. The whole base attack is this × DEX (see combat.baseAttack). */
export const weaponWatt = (i: GearItem): number =>
  P.WATT_BASE * (P.WATT_MAX / P.WATT_BASE) ** ((i.lvl - 1) / (MAX_LEVEL - 1));

/** An armor piece soaks this share of the damage taken, capped so you never
 *  become invincible: 6% at Lv.1, 40% from Lv.35 on. */
export const armorSoak = (i: GearItem): number => Math.min(40, 5 + i.lvl) / 100;

/** The two slots. Both start empty (naked and bowless at Lv.1). */
export const gear = { weapon: null as GearItem | null, armor: null as GearItem | null };

/** True when `item` is worth putting on over what is in its slot. */
export const isUpgrade = (item: GearItem): boolean =>
  (gear[item.kind]?.lvl ?? 0) < item.lvl;

/** Spare pieces, in the order they were picked up. */
export const BAG_SIZE = 4;
export const bag: GearItem[] = [];
export const bagFull = (): boolean => bag.length >= BAG_SIZE;

/** True when picking this piece up would succeed: an upgrade goes straight on,
 *  a lesser piece needs room in the bag. */
export const takeable = (item: GearItem): boolean => isUpgrade(item) || !bagFull();

/** Put a piece on if it is an upgrade (the old one goes in the bag, room
 *  permitting), else stow it in the bag. False when it fit nowhere. */
export function equip(item: GearItem): boolean {
  if (!takeable(item)) return false;
  if (isUpgrade(item)) {
    const old = gear[item.kind];
    gear[item.kind] = item;
    if (old && !bagFull()) bag.push(old);
    recalcStats(); // the new bow's watt is your attack now (see recalcStats)
    return true;
  }
  bag.push(item);
  return true;
}

/** Put on the bag's i-th piece, whatever its level; what it replaces
 *  takes its place in the bag. */
export function wear(i: number): boolean {
  const item = bag[i];
  if (!item) return false;
  const old = gear[item.kind];
  gear[item.kind] = item;
  if (old) bag[i] = old; else bag.splice(i, 1);
  recalcStats(); // the piece you just put on is your attack now
  return true;
}

/** Take off what is in a slot, into the bag (if there is room). */
export function unequip(kind: GearKind): boolean {
  const item = gear[kind];
  if (!item || bagFull()) return false;
  gear[kind] = null; bag.push(item);
  recalcStats(); // back to the 10-watt bow you always have
  return true;
}

/** Wipe the slots and the bag back to nothing (a new run). */
export function clearGear(): void {
  gear.weapon = null; gear.armor = null; bag.length = 0;
  recalcStats();
}

/* ---------------- Drops ----------------
 * A defeated enemy sometimes leaves a piece behind, scaled to its own
 * level. It falls to the floor under it and sits there until you walk over it;
 * an upgrade goes straight on (see equip), a lesser piece into the bag. */

export interface GearDrop {
  item: GearItem;
  x: number; y: number;
  /** It pops up and falls like a coin pile until it lands. */
  vy: number; landed: boolean;
  /** s left before it fades (same lifetime as a coin pile). */
  t: number;
}

/** Roughly one enemy in twelve; a boss always leaves one. */
export const GEAR_CHANCE = 1 / 12;

export const gearDrops: GearDrop[] = [];
/** A piece just picked up, on its way into your hands (the item is already
 *  yours, this is the sight of it leaving the floor): t counts up to CARRY_T.
 *  A pet fetches it, so it flies to the pet; you take it where you stand. */
export interface Carrying { x: number; y: number; item: GearItem; t: number; byPet: boolean }
export const carrying: Carrying[] = [];
export const CARRY_T = 0.25; // s, the same flight a coin pile takes
/** A piece rests this many px above the floor (its tile's footing). */
const GEAR_LIFT = 4;
/** The floor the drops lie on: they are left behind with it, like coins. */
let onFloor: Floor | null = null;

export function dropGear(m: Mob): void {
  if (Math.random() > (m.boss ? 1 : GEAR_CHANCE)) return;
  const kind: GearKind = Math.random() < 0.5 ? 'weapon' : 'armor';
  gearDrops.push({ item: gearFor(kind, m.level), x: m.x, y: m.y + m.h - GEAR_LIFT, vy: -150, landed: false, t: COIN_LIFE });
}

/** Fade the pieces left on the floor and pick up (with X) the ones under you. */
export function updateGear(dt: number): void {
  if (onFloor !== game.floor) { gearDrops.length = 0; carrying.length = 0; onFloor = game.floor; }
  for (let i = carrying.length - 1; i >= 0; i--) if ((carrying[i].t += dt) >= CARRY_T) carrying.splice(i, 1);
  const picking = pressed('pick-up'); // gear is picked up with X, not on contact
  for (let i = gearDrops.length - 1; i >= 0; i--) {
    const d = gearDrops[i];
    d.t -= dt;
    if (d.t <= 0) { gearDrops.splice(i, 1); continue; }
    fallDrop(d, dt, GEAR_LIFT);
    if (!picking) continue;
    if (Math.abs(d.x - player.x) > 14) continue;
    if (Math.abs(d.y - (player.y + player.h)) > 16) continue;
    takeGear(d);
  }
}

/** Take a piece off the floor: worn if it's an upgrade, else bagged. False
 *  (and it stays lying there) when it's no upgrade and the bag is full.
 *  `byPet` (the pet fetching it) sends the tile flying to the pet. */
export function takeGear(d: GearDrop, byPet = false): boolean {
  const on = isUpgrade(d.item);
  if (!equip(d.item)) return false;
  gearDrops.splice(gearDrops.indexOf(d), 1);
  carrying.push({ x: d.x, y: d.y, item: d.item, t: 0, byPet });
  logMsg(`${on ? 'Equipped' : 'Bagged'} ${d.item.name} Lv.${d.item.lvl}`);
  return true;
}

/* The two numbers everything else reads. */
/** The equipped weapon's watt (10 with no weapon): the base attack's attack
 *  term. Multiplied by DEX in combat.baseAttack. */
export const baseWatt = (): number => (gear.weapon ? weaponWatt(gear.weapon) : P.WATT_BASE);
export const gearSoak = (): number => (gear.armor ? armorSoak(gear.armor) : 0);
