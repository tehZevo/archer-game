import { bump } from './achievements';
import { P, SKILLS, startsLearned } from './config';
import { game, levelCurve, player } from './state';
import { pressed } from './input';
import { surfaceBetween, surfaceYAt } from './physics';
import { sfx } from './audio';
import { openStylist } from './stylist';
import { openBoard } from './quests';
import { lastTown, placeName } from './world';
import { openPetShop } from './pets';
import { openChairShop } from './chairs';
import { visitSage } from './sage';
import { equip, gearFor, weaponWatt, armorSoak } from './gear';
import { addPotion, clearInventory, inventory, potionCount, setPotions } from './inventory';
import type { GearItem, GearKind } from './gear';
import type { Item } from './inventory';
import { mobLevel } from './world';
import { activeSkill, recalcStats, STAT_KEYS, upgradesOf } from './progress';
import { shopTabBox } from './economydraw';
import type { Floor, Mob, Npc, SkillKey } from './types';

/* ============================================================
   ECONOMY
   Coins and potions. A defeated enemy drops a pile of coins
   (worth more on higher floors) that falls onto the platform;
   stand on it and press X to pick it up (it flies to you with a
   chime). Landed piles bob gently and fade after 5 minutes. Coins buy potions from the town shopkeeper (press Up
   beside them); A drinks an HP potion, S an MP potion. All of it
   is local (enemies are local too) and saved. Pets come from the pet
   keeper (pets.ts).
   ============================================================ */

/** What you carry (saved). Coins live here; the potions are a stack in the
 *  inventory grid, read and written through these accessors. You start with a
 *  small kit of potions. */
export const START_POTIONS = 3;
export const wallet = {
  coins: 0,
  get hp(): number { return potionCount('hp'); },
  set hp(n: number) { setPotions('hp', n); },
  get mp(): number { return potionCount('mp'); },
  set mp(n: number) { setPotions('mp', n); },
};

/** The kit every run begins with: two stacks at the start of the grid. */
function startingKit(): void {
  clearInventory();
  addPotion('hp', START_POTIONS);
  addPotion('mp', START_POTIONS);
}

// the accessors have no storage of their own, so the grid opens holding the kit
startingKit();

/** Back to the starting kit: a fresh start clears your gold and potions too. */
export function resetWallet(): void { wallet.coins = 0; startingKit(); }

/** A pile of coins on the floor. */
export interface Coin { x: number; y: number; vy: number; v: number; t: number; landed: boolean }
export const drops: Coin[] = [];

/** Something dropped on the floor (a coin pile, a piece of gear): it pops up,
 *  falls, and lands on the first surface under it, `lift` px above it. */
export interface Dropped { x: number; y: number; vy: number; landed: boolean }
export function fallDrop(o: Dropped, dt: number, lift = 0): void {
  if (o.landed) return;
  const prev = o.y + lift;
  o.vy = Math.min(o.vy + P.GRAVITY * dt, P.TERMINAL);
  o.y += o.vy * dt;
  const s = o.vy > 0 ? surfaceBetween(o.x, 6, prev - 2, o.y + lift + 2) : null;
  if (s) { o.y = surfaceYAt(s, o.x) - lift; o.vy = 0; o.landed = true; }
}
/** Piles just picked up, flying into you (already in the wallet): t counts up to FLY_T. */
export interface Flying { x: number; y: number; v: number; t: number }
export const flying: Flying[] = [];
export const FLY_T = 0.25;       // s a picked-up pile takes to reach you

export const COIN_LIFE = 300;    // s before an uncollected pile vanishes (5 minutes)
export const PICK_R = 16;        // px from your centre a pile can be picked up
export const POTION_HEAL = 0.4;  // a potion restores 40% of max HP / MP
export const POTION_CD = 0.6;    // s between potions
export const PRICES = { hp: 30, mp: 30 };

/** Coins a defeated enemy drops: an exponential 10 at Lv.1 to 1000 at Lv.100
 *  (the same curve as enemy HP), each pile 80–100% of that. */
export const COIN_1 = 10, COIN_100 = 1000;
export function coinValue(level: number, r = Math.random()): number {
  const base = COIN_1 * (COIN_100 / COIN_1) ** levelCurve(level);
  return Math.round(base * (0.8 + 0.2 * r));
}

export function dropCoins(m: Mob): void {
  sameFloor();
  drops.push({ x: m.x, y: m.y + m.h - 6, vy: -150, v: coinValue(m.level), t: COIN_LIFE, landed: false });
}

let potT = 0;
let onFloor: Floor | null = null;
/** On a new floor, the piles left behind are gone. */
function sameFloor(): void {
  if (onFloor !== game.floor) { drops.length = 0; flying.length = 0; onFloor = game.floor; }
}

/** Fall, land, fade; pick up with X; drink with A / S. Call each step. */
export function updateEconomy(dt: number): void {
  sameFloor();
  for (let i = flying.length - 1; i >= 0; i--) if ((flying[i].t += dt) >= FLY_T) flying.splice(i, 1);
  for (let i = drops.length - 1; i >= 0; i--) {
    const c = drops[i];
    c.t -= dt;
    if (c.t <= 0) { drops.splice(i, 1); continue; }
    fallDrop(c, dt);
  }

  if (pressed('pick-up')) pickUp();
  potT = Math.max(0, potT - dt);
  if (pressed('hp-potion')) drink('hp');
  if (pressed('bolt-flurry')) drink('mp');
}

/** Piles near your feet go into the wallet. Returns how many coins. */
export function pickUp(): number {
  const feet = player.y + player.h;
  let got = 0;
  for (let i = drops.length - 1; i >= 0; i--) {
    const c = drops[i];
    if (Math.abs(c.x - player.x) <= PICK_R && Math.abs(c.y - feet) <= 12) {
      got += c.v; drops.splice(i, 1);
      flying.push({ x: c.x, y: c.y, v: c.v, t: 0 });
    }
  }
  wallet.coins += got;
  bump('coins', got);
  if (got) sfx.coin();
  return got;
}

/** Drink a potion (if you have one, need it, and aren't still drinking). */
export function drink(kind: 'hp' | 'mp'): boolean {
  const cur = kind === 'hp' ? player.hp : player.mp, max = kind === 'hp' ? player.hpMax : player.mpMax;
  if (wallet[kind] <= 0 || cur >= max || potT > 0 || player.hp <= 0) return false;
  wallet[kind]--;
  potT = POTION_CD;
  const v = Math.min(max, cur + Math.ceil(max * POTION_HEAL));
  if (kind === 'hp') player.hp = v; else player.mp = v;
  game.fx.push({ type: 'hit', x: player.x, y: player.y + 6, t: 0.2 });
  return true;
}

/* ---------------- NPCs and the shop ---------------- */

/** How close (px) you must stand to talk (clear of the deck's portal and ladder). */
export const NPC_R = 8;

/** The NPC you're standing next to, if any. */
export function npcNear(): Npc | null {
  const feet = player.y + player.h;
  return (game.floor.npcs ?? []).find((n) => Math.abs(n.x - player.x) < NPC_R && Math.abs(n.y - feet) < 6) ?? null;
}

/** The shop window (open while browsing; the world waits). `sel` indexes
 *  whichever list is showing, and `selling` picks the list: the shop's stock
 *  to buy from, your bag to sell from. */
export const shop = { open: false, sel: 0, selling: false };
/** A line in the shop window. Potions are always stocked; the
 *  gear rows are made for the town you are standing in (see shopStock).
 *  The sell list uses the same shape for a row of your bag (see sellList). */
export interface ShopRow {
  kind: ShopKind;
  name: string;
  /** The key that drinks it, shown next to a potion. */
  key: string;
  desc: string;
  /** Coins it costs to buy (and, on the sell side, what he pays). */
  price: number;
  /** Gear rows carry the actual piece on offer. */
  item?: GearItem;
  /** Sell rows: the grid slot the item comes out of. */
  slot?: number;
  /** Sell rows: how many you carry (a potion stack; gear is one). */
  count?: number;
}

export type ShopKind = 'hp' | 'mp' | 'weapon' | 'armor';

/** Gear costs more the higher up the tower it is made for, and a weapon costs
 *  more than the armour piece it is paired with. */
export const gearPrice = (lvl: number, kind: GearKind = 'weapon'): number =>
  kind === 'weapon' ? 40 + lvl * 25 : 30 + lvl * 20;

/** What the shopkeeper pays for a stock row: half what it costs to buy. */
export const sellPrice = (row: ShopRow): number => Math.round(row.price / 2);

/** How many of a stock row you carry: the whole stack for a potion, the
 *  matching pieces lying in the grid for a piece of gear. */
export const stockCount = (row: ShopRow): number =>
  row.item ? inventory.filter((s) => s.what === 'gear' && s.gear.name === row.name).length
    : wallet[row.kind as 'hp' | 'mp'];

/* ---------------- selling the whole bag ----------------
   The shopkeeper buys anything, not just the four things he stocks, so the
   sell list is the inventory grid itself: one row per slot, priced off that
   item's own value. A potion stack is a single row that peels one at a time. */

/** What an item is worth new: gear by the level it was made for and its kind,
 *  a potion by its shelf price. */
export const itemValue = (item: Item): number =>
  item.what === 'gear' ? gearPrice(item.gear.lvl, item.gear.kind) : PRICES[item.potion];

/** What the shopkeeper pays for one of them: half its value. */
export const itemSellPrice = (item: Item): number => Math.round(itemValue(item) / 2);

/** The line under an item's name: what it does. */
export const itemDesc = (item: Item): string =>
  item.what === 'potion' ? `RESTORES ${Math.round(POTION_HEAL * 100)}% ${item.potion.toUpperCase()}`
    : item.gear.kind === 'weapon' ? `${Math.round(weaponWatt(item.gear))} WATT`
      : `SOAKS ${Math.round(armorSoak(item.gear) * 100)}% DAMAGE`;

/** The shop's sell list: everything in the bag, in the grid's own order, so a
 *  mob's drop sells in any town. */
export function sellList(): ShopRow[] {
  return inventory.map((item, slot) => ({
    kind: item.what === 'gear' ? item.gear.kind : item.potion,
    name: item.what === 'gear' ? item.gear.name : `${item.potion.toUpperCase()} POTION`,
    key: '',
    desc: itemDesc(item),
    price: itemSellPrice(item),
    item: item.what === 'gear' ? item.gear : undefined,
    slot,
    count: item.what === 'gear' ? 1 : item.count,
  }));
}

/** The list the window shows right now: the shop's stock, or your bag. */
export const shopRows = (): ShopRow[] => (shop.selling ? sellList() : shopStock());

/** The shopkeeper's stock: potions, plus a weapon and an armor
 *  piece built for this town's level, so each town sells its own tier. */
export function shopStock(): ShopRow[] {
  const lvl = mobLevel(game.floor.place);
  const bow = gearFor('weapon', lvl), plate = gearFor('armor', lvl);
  return [
    { kind: 'hp', name: 'HP POTION', key: 'A', desc: itemDesc({ what: 'potion', potion: 'hp', count: 1 }), price: PRICES.hp },
    { kind: 'mp', name: 'MP POTION', key: 's', desc: itemDesc({ what: 'potion', potion: 'mp', count: 1 }), price: PRICES.mp },
    { kind: 'weapon', name: bow.name, key: '', price: gearPrice(bow.lvl, 'weapon'), item: bow,
      desc: `${itemDesc({ what: 'gear', gear: bow })} - LV.${bow.lvl}` },
    { kind: 'armor', name: plate.name, key: '', price: gearPrice(plate.lvl, 'armor'), item: plate,
      desc: `${itemDesc({ what: 'gear', gear: plate })} - LV.${plate.lvl}` },
  ];
}

/* ---------------- the trainer (respec) ----------------
   From the third town (Lanternhollow) up, a trainer stands beside the
   shopkeeper. Two services, both paid in coins: swap a skill slot over to
   its other branch (keeping the SP you put into it), or refund every AP
   and SP spent and start the build over. */

/** The trainer's window (open while browsing; the world waits). */
export const trainer = { open: false, sel: 0 };

/** What each service costs. Swapping one slot is cheap; rebuilding the whole
 *  build costs more. */
export const RESPEC_PRICES = { swap: 100, reset: 500 };

/** The slots the trainer can respec, and the label the menu gives each. */
export const TRAINER_SLOTS: { slot: SkillKey; label: string }[] = [
  { slot: 'double-shot', label: 'MAIN' }, { slot: 'rush-toss', label: 'LAUNCH' }, { slot: 'rising-arrows', label: 'LINK' },
];

/** Every skill the slot can be: its base first, then each competing branch. */
export const slotBranches = (slot: SkillKey): SkillKey[] => [slot, ...upgradesOf(slot)];

/** Swap a slot to its next branch, keeping the SP you paid for. False if you
 *  can't afford it. */
export function swapBranch(slot: SkillKey): boolean {
  if (wallet.coins < RESPEC_PRICES.swap) return false;
  const list = slotBranches(slot), cur = activeSkill(slot).id;
  if (!player.ranks[cur]) return false; // nothing bought on this slot to swap
  const next = list[(list.indexOf(cur) + 1) % list.length];
  const keep = player.ranks[cur];
  list.forEach((k) => { player.ranks[k] = k === next ? keep : false; });
  wallet.coins -= RESPEC_PRICES.swap;
  sfx.coin();
  return true;
}

/** Skills the Archer starts with (free, so a reset gives them back). */
const FREE_RANKS = (Object.keys(SKILLS) as SkillKey[]).filter(startsLearned).length;

/** Refund every AP and SP spent, back to the starting skills. */
export function resetPoints(): boolean {
  if (wallet.coins < RESPEC_PRICES.reset) return false;
  player.ap += STAT_KEYS.reduce((n, k) => n + player.stats[k], 0);
  STAT_KEYS.forEach((k) => { player.stats[k] = 0; });
  player.sp += (Object.keys(player.ranks) as SkillKey[]).reduce((n, k) => n + (player.ranks[k] ? 1 : 0), 0) - FREE_RANKS;
  (Object.keys(player.ranks) as SkillKey[]).forEach((k) => { player.ranks[k] = startsLearned(k); });
  recalcStats();
  wallet.coins -= RESPEC_PRICES.reset;
  sfx.coin();
  return true;
}

/** Buy one of an item; false if you can't afford it or can't carry more. */
export function buy(kind: ShopKind): boolean {
  const row = shopStock().find((r) => r.kind === kind);
  if (!row) return false;
  if (wallet.coins < row.price) return false;
  // gear goes straight into the inventory grid (see gear.ts)
  if (row.item) {
    if (!equip({ ...row.item })) return false; // the grid is full
    wallet.coins -= row.price;
    return true;
  }
  const pot = kind as 'hp' | 'mp';
  if (!addPotion(pot)) return false; // the stack is full
  wallet.coins -= row.price;
  return true;
}

/** Sell one of the row's item: a whole piece off the grid, one potion off its
 *  stack. The rows come from the bag, so the row is there as long as the
 *  window's cursor points at it. */
export function sell(row: ShopRow): boolean {
  const slot = inventory[row.slot ?? -1];
  if (!slot) return false;
  if (slot.what === 'potion') {
    if (slot.count <= 0) return false;
    slot.count--;
  } else inventory.splice(row.slot!, 1);
  wallet.coins += row.price;
  sfx.coin();
  return true;
}

/** Up beside an NPC talks to them (the shopkeeper opens the shop). */
export function talk(): boolean {
  if (!player.onGround || player.climb || !pressed('up')) return false;
  const n = npcNear();
  if (!n) return false;
  if (n.kind === 'shop') { shop.open = true; shop.sel = 0; shop.selling = false; }
  if (n.kind === 'trainer') { trainer.open = true; trainer.sel = 0; }
  if (n.kind === 'pets') openPetShop();
  if (n.kind === 'stylist') openStylist(placeName(game.floor.place));
  if (n.kind === 'board') openBoard(lastTown(game.floor.place));
  if (n.kind === 'sage') visitSage();
  if (n.kind === 'chairs') openChairShop();
  sfx.npc(); // you hear the window open, not just see it
  return true;
}

/** A click on the shop's BUY / SELL tab bar switches sides (the tabs are
 *  clickable, as the Esc menu's strip is). */
export function shopTap(x: number, y: number): void {
  for (const selling of [false, true]) {
    const r = shopTabBox(selling);
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) { shop.selling = selling; shop.sel = 0; return; }
  }
}

/** Shop input: Left/Right flip the window between the stock you buy from and
 *  the bag you sell to, Up/Down pick a row, Z buys (and sells, on the sell
 *  tab), X sells, Esc closes. On the buy side, X flips over to the sell tab. */
export function shopInput(): void {
  if (pressed('left') || pressed('right')) { shop.selling = pressed('right'); shop.sel = 0; return; }
  const rows = shopRows(), n = rows.length;
  if (!n) { if (pressed('escape')) shop.open = false; return; }
  shop.sel = Math.min(shop.sel, n - 1);
  if (pressed('up')) shop.sel = (shop.sel + n - 1) % n;
  if (pressed('down')) shop.sel = (shop.sel + 1) % n;
  if (pressed('double-shot') || pressed('enter') || pressed(' ')) {
    if (shop.selling) sell(rows[shop.sel]); else buy(rows[shop.sel].kind);
  }
  if (pressed('x')) {
    // X on the buy side crosses the counter, landing on that same thing in the bag
    if (!shop.selling) {
      shop.selling = true;
      shop.sel = Math.max(0, sellList().findIndex((r) => r.kind === rows[shop.sel].kind));
    } else sell(rows[shop.sel]);
  }
  if (pressed('escape')) shop.open = false;
}

/** The trainer's menu: Up/Down picks a service, Z takes it, Esc or X closes.
 *  The rows are the three skill slots (swap that slot's branch), then the
 *  full reset at the bottom. */
export const TRAINER_ITEMS = [...TRAINER_SLOTS.map((s) => s.label), 'FULL RESET'];

export function trainerInput(): void {
  const n = TRAINER_ITEMS.length;
  if (pressed('up')) trainer.sel = (trainer.sel + n - 1) % n;
  if (pressed('down')) trainer.sel = (trainer.sel + 1) % n;
  if (pressed('double-shot') || pressed('enter') || pressed(' ')) {
    if (trainer.sel === n - 1) resetPoints();
    else swapBranch(TRAINER_SLOTS[trainer.sel].slot);
  }
  if (pressed('escape') || pressed('pick-up')) trainer.open = false;
}
