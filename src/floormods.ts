import { game } from './state';
import { isIcy } from './world';
import type { FloorMod } from './types';

/* ============================================================
   FLOOR MODIFIERS
   Now and then a combat floor rolls a modifier that changes how
   it plays, and pays more coins for the trouble. Rolled from the
   floor's seed, so everyone in the channel gets the same one.
   Icy ground is a property of the cold areas today (see world.ts),
   so the pool is empty; the hooks below stay for the next modifier.
   ============================================================ */

/** What a modifier needs: the areas it appears in, how often, its HUD label and coin bonus. */
type FloorModDef = { areas: string[]; chance: (area: string) => number; label: string; coins: number };

export const FLOOR_MODS: Record<string, FloorModDef> = {};
/** On ice, how much of your usual grip (acceleration and friction) you keep. */
export const ICE_GRIP = 0.2;

/** The modifiers a combat floor in `area` rolls (r: the floor's own random stream). */
export function rollMods(area: string, r: () => number): FloorMod[] {
  return (Object.keys(FLOOR_MODS) as FloorMod[]).filter((k) => FLOOR_MODS[k].areas.includes(area) && r() < FLOOR_MODS[k].chance(area));
}

export const hasMod = (m: FloorMod): boolean => !!game.floor.mods?.includes(m);

/** Your grip on the ground (1 = normal): the cold areas are slippery on every floor. */
export const grip = (): number => (isIcy(game.floor.place) ? ICE_GRIP : 1);

/** Coins are worth more on a modified floor. */
export const coinMult = (): number => (game.floor.mods ?? []).reduce((k, m) => k * FLOOR_MODS[m].coins, 1);

/** "ICY +50% COINS", for the HUD (empty on a normal floor). */
export function modLine(): string {
  const mods = game.floor.mods ?? [];
  if (!mods.length) return '';
  return `${mods.map((m) => FLOOR_MODS[m].label).join(' ')} +${Math.round((coinMult() - 1) * 100)}% COINS`;
}
