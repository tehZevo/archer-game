import { P } from './config';
import { MAX_LEVEL, recalcStats, statTotal } from './progress';
import { COIN_LIFE, fallDrop } from './economy';
import { addGear, addTrophy, clearInventory, invFull, inventory, itemLabel, type FloorItem } from './inventory';
import { game, logMsg, player } from './state';
import { pressed } from './input';
import type { DropTable, Floor, Mob } from './types';

/* ============================================================
 * Equipment: a weapon and an armor piece, one equipped per slot,
 * plus a 30-slot inventory of spares (see inventory.ts).
 *
 * Every piece you pick up goes into the inventory; what you wear is
 * only what you put on from there. Each piece keeps its own name and
 * level, and is scaled to the level it is found or bought at, so a
 * bow picked up in the Craggy Mountains is worth more than one
 * bought on the Beach.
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

/** An armour piece's DEF: the flat amount of damage it takes off a hit. It
 *  scales exponentially with the level it's made for — 4 at Lv.1, 1200 at
 *  Lv.100 — so it tracks mob damage and stays worth about the same share
 *  (a third) of a hit at every level. */
export const armorDef = (i: GearItem): number =>
  P.DEF_BASE * (P.DEF_END / P.DEF_BASE) ** ((i.lvl - 1) / (MAX_LEVEL - 1));

/** The two slots. Both start empty (naked and bowless at Lv.1). */
export const gear = { weapon: null as GearItem | null, armor: null as GearItem | null };

/** True when `item` beats what is in its slot (the bag's sort order). */
export const isUpgrade = (item: GearItem): boolean =>
  (gear[item.kind]?.lvl ?? 0) < item.lvl;

/** The VIT you need in the arm to draw a weapon: 40% of its level, rounded
 *  up, so the bow you can lift is a build choice (a Lv.96 Longbow wants 39).
 *  Armour has no requirement: one gate, one slot. */
export const req = (item: GearItem): number =>
  item.kind === 'weapon' ? Math.ceil(item.lvl * 0.4) : 0;

/** True when your VIT is enough to put `item` on. */
export const liftable = (item: GearItem): boolean => statTotal('vit') >= req(item);

/** True when picking this up would succeed: a stack always has room for one
 *  more, a piece of gear needs a free slot. */
export const takeable = (item: FloorItem): boolean => item.what === 'trophy' || !invFull();

/** Put a piece of gear in the inventory grid. False when it is full. */
export function equip(item: GearItem): boolean {
  return addGear(item);
}

/** Put on the grid's i-th piece, if your VIT is enough to lift it; what it
 *  replaces takes its place in the grid. */
export function wear(i: number): boolean {
  const slot = inventory[i];
  if (!slot || slot.what !== 'gear' || !liftable(slot.gear)) return false;
  const old = gear[slot.gear.kind];
  gear[slot.gear.kind] = slot.gear;
  if (old) slot.gear = old; else inventory.splice(i, 1);
  recalcStats(); // the piece you just put on is your attack now
  return true;
}

/** Take off what is in a slot, into the grid (if there is room). */
export function unequip(kind: GearKind): boolean {
  const item = gear[kind];
  if (!item) return false;
  if (!addGear(item)) { logMsg('Your bag is full'); return false; } // it stays on
  gear[kind] = null;
  recalcStats(); // back to the 10-watt bow you always have
  return true;
}

/** Wipe the slots and the grid back to nothing (a new run). */
export function clearGear(): void {
  gear.weapon = null; gear.armor = null; clearInventory();
  recalcStats();
}

/* ---------------- Drops ----------------
 * A defeated enemy rolls its drop table: its trophy (see the `drop` on each
 * MOB_TYPES row, #750) plus a weapon and an armour piece, each on its own.
 * Whatever lands falls to the floor under the body and sits there until you
 * walk over it, then stacks in the bag. */

export interface GearDrop {
  item: FloorItem;
  x: number; y: number;
  /** It pops up and falls like a coin pile until it lands. */
  vy: number; landed: boolean;
  /** s left before it fades (same lifetime as a coin pile). */
  t: number;
}

/** What a mob with no `drops` of its own rolls: the trophy at one in twelve,
 *  each piece of gear at one in a hundred and twenty. */
export const DEFAULT_DROPS: DropTable = {
  trophy: P.TROPHY_CHANCE, weapon: P.GEAR_CHANCE, armor: P.GEAR_CHANCE,
};

/** The table one kill rolls: the defaults, with whatever the mob overrides.
 *  A boss takes everything. */
export const dropTable = (m: Mob): DropTable =>
  m.boss ? { trophy: 1, weapon: 1, armor: 1 } : { ...DEFAULT_DROPS, ...m.type.drops };

export const gearDrops: GearDrop[] = [];
/** A piece just picked up, on its way into your hands (the item is already
 *  yours, this is the sight of it leaving the floor): t counts up to CARRY_T.
 *  A pet fetches it, so it flies to the pet; you take it where you stand. */
export interface Carrying { x: number; y: number; item: FloorItem; t: number; byPet: boolean }
export const carrying: Carrying[] = [];
export const CARRY_T = 0.25; // s, the same flight a coin pile takes
/** A piece rests this many px above the floor (its tile's footing). */
const GEAR_LIFT = 4;
/** The floor the drops lie on: they are left behind with it, like coins. */
let onFloor: Floor | null = null;

/** Roll the mob's table and drop what lands: one pile per piece, all three
 *  can land on the same kill. Gear is made for the enemy's level. */
export function dropGear(m: Mob): void {
  const t = dropTable(m), y = m.y + m.h - GEAR_LIFT;
  const drop = (item: FloorItem): void => {
    gearDrops.push({ item, x: m.x, y, vy: -150, landed: false, t: COIN_LIFE });
  };
  if (Math.random() < t.trophy) drop({ what: 'trophy', trophy: m.type.drop ?? 'Trophy', count: 1 });
  if (Math.random() < t.weapon) drop({ what: 'gear', gear: gearFor('weapon', m.level) });
  if (Math.random() < t.armor) drop({ what: 'gear', gear: gearFor('armor', m.level) });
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

/** Take a piece off the floor into the grid. False (and it stays lying there)
 *  when the grid is full. `byPet` (the pet fetching it) sends the tile flying
 *  to the pet. */
export function takeGear(d: GearDrop, byPet = false): boolean {
  if (!takeable(d.item)) return false;
  if (d.item.what === 'gear') equip(d.item.gear); else addTrophy(d.item.trophy, d.item.count);
  gearDrops.splice(gearDrops.indexOf(d), 1);
  carrying.push({ x: d.x, y: d.y, item: d.item, t: 0, byPet });
  logMsg(`Bagged ${itemLabel(d.item)}`);
  return true;
}

/* The two numbers everything else reads. */
/** The equipped weapon's watt (10 with no weapon): the base attack's attack
 *  term. Multiplied by DEX in combat.baseAttack. */
export const baseWatt = (): number => (gear.weapon ? weaponWatt(gear.weapon) : P.WATT_BASE);
export const gearDef = (): number => (gear.armor ? armorDef(gear.armor) : 0);
