import type { GearItem } from './gear';

/* ============================================================
   INVENTORY
   Thirty slots, one item each, shown as a cell grid on the Esc
   menu's INVENTORY tab. A piece of gear takes a slot on its own;
   a stack of potions is a single slot carrying a count, so thirty
   slots means thirty kinds of thing, not thirty individual potions.
   The equipped weapon and armour live outside the grid (see gear.ts).
   ============================================================ */

export const SLOTS = 30;
/** Potions of one kind a stack holds. */
export const CARRY_MAX = 99;

export type PotionKind = 'hp' | 'mp';

/** A slot holding one piece of gear. */
export interface GearSlot { what: 'gear'; gear: GearItem }
/** A slot holding a stack of one kind of potion. */
export interface PotionStack { what: 'potion'; potion: PotionKind; count: number }
export type Item = GearSlot | PotionStack;

/** The carried items, in the order they were picked up. The grid draws its
 *  empty slots after the last one. */
export const inventory: Item[] = [];

/** True when there is no room for one more item. */
export const invFull = (): boolean => inventory.length >= SLOTS;

/** Put a piece of gear in the grid. False when it is full. */
export function addGear(item: GearItem): boolean {
  if (invFull()) return false;
  inventory.push({ what: 'gear', gear: item });
  return true;
}

/** The slot holding this kind's potions, if you carry any. */
const stackOf = (kind: PotionKind): PotionStack | undefined =>
  inventory.find((i): i is PotionStack => i.what === 'potion' && i.potion === kind);

/** How many potions of this kind you carry. */
export const potionCount = (kind: PotionKind): number => stackOf(kind)?.count ?? 0;

/** The slot for this kind, opening one at the end of the grid. Null when
 *  the grid is full. */
function stackFor(kind: PotionKind): PotionStack | null {
  let stack = stackOf(kind);
  if (stack || invFull()) return stack ?? null;
  inventory.push((stack = { what: 'potion', potion: kind, count: 0 }));
  return stack;
}

/** Set the stack to `n` potions, opening a slot for the kind if you carry
 *  none of it yet. Used by the shop and by a loaded save. */
export function setPotions(kind: PotionKind, n: number): void {
  const stack = stackFor(kind);
  if (stack) stack.count = Math.max(0, Math.min(CARRY_MAX, Math.round(n)));
}

/** Add `n` potions of one kind to the stack, opening a slot if needed. */
export function addPotion(kind: PotionKind, n = 1): boolean {
  const stack = stackFor(kind);
  if (!stack || stack.count + n > CARRY_MAX) return false;
  stack.count += n;
  return true;
}

/** Drink one potion off the stack. The stack stays in the grid at zero. */
export function takePotion(kind: PotionKind): boolean {
  const stack = stackOf(kind);
  if (!stack || stack.count <= 0) return false;
  stack.count--;
  return true;
}

/** Drop the grid's contents (a new run). */
export function clearInventory(): void { inventory.length = 0; }
