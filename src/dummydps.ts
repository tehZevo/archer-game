import { DUMMY_DPS } from './config';
import { game } from './state';
import type { DpsMeter, DpsRead, Mob } from './types';

/** A combo's reading `len` s in: its damage over that time (at least MIN_T). */
const reading = (dmg: number, len: number): DpsRead => ({ dps: dmg / Math.max(len, DUMMY_DPS.MIN_T), len });

/** The training dummy took `dmg`: start a combo, or add to the running one. */
export function dpsHit(m: Mob, dmg: number): void {
  dpsTick(m);
  const meter = m.dps;
  if (meter?.live) {
    meter.dmg += dmg;
    meter.end = game.time;
    return;
  }
  m.dps = { dmg, start: game.time, end: game.time, live: true, last: meter?.last, best: meter?.best };
}

/** End the combo once DUMMY_DPS.GAP s pass with no hits: freeze its reading
 *  (over first to last hit, not the wait after) as LAST, and maybe BEST. */
export function dpsTick(m: Mob): void {
  const meter = m.dps;
  if (!meter?.live || game.time - meter.end < DUMMY_DPS.GAP) return;
  meter.live = false;
  const final = dpsFinal(meter);
  meter.last = final;
  const counts = final.len >= DUMMY_DPS.BEST_MIN;
  if (counts && (!meter.best || final.dps > meter.best.dps)) meter.best = final;
}

/** The combo's reading, with the millisecond noise of frame-stepped `game.time` rounded off. */
const dpsFinal = (meter: DpsMeter): DpsRead => reading(meter.dmg, Math.round((meter.end - meter.start) * 1000) / 1000);

/** What the meter shows now: live, damage so far over the time since the
 *  first hit (waits count); frozen, the finished combo's final reading. */
export function dpsNow(meter: DpsMeter): DpsRead {
  if (!meter.live) return dpsFinal(meter);
  return reading(meter.dmg, game.time - meter.start);
}
