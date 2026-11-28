import { game, player } from './state';
import { corpses } from './deaths';
import { pet } from './pets';
import { gearDrops } from './gear';
import { drops, flying } from './economy';

/* ============================================================
   RENDER INTERPOLATION
   The world steps at a fixed 30 Hz (loop.ts), but the display draws every
   frame. Before each step we note what moves (positions, the camera, the
   clocks effects and fades read); a frame then draws the world blended
   between that note and the step after it, `alpha` (clock.acc / P.STEP)
   of the way along, and puts the real values back once drawn. Nothing in
   the simulation ever sees the blended values. Draw code rounds positions
   to whole pixels as always, so the art stays crisp.
   ============================================================ */

/** A value that moved further than this in one step jumped (a warp, a
 *  respawn, a timer reset): it's drawn where it is, not swept across. */
const JUMP = 48;

/** An object and the numeric fields of it to blend. */
type Tracked = [Record<string, number>, readonly string[]];

const POS = ['x', 'y'] as const;
const POS_T = ['x', 'y', 't'] as const;

const as = (o: object): Record<string, number> => o as Record<string, number>;
const each = (list: object[], fields: readonly string[]): Tracked[] => list.map((o) => [as(o), fields]);
/** A table of timers (cooldowns by slot): every key in it. */
const table = (o: Record<string, number>): Tracked => [o, Object.keys(o)];

/** Everything that moves or counts down between steps and is drawn. */
function tracked(): Tracked[] {
  return [
    [as(player), ['x', 'y', 'castT']],
    [as(player.rush), ['dist']],
    [as(player.blitz), ['t']],
    [as(game.cam), POS],
    [as(pet), POS],
    table(player.cd), table(player.usedT), table(player.readyT),
    ...each(game.mobs, POS),
    ...each(game.shots, POS_T),
    ...each(game.fx, POS_T),
    ...each(game.dmgNums, ['x', 'y', 't', 'delay']),
    ...each(drops, POS_T),
    ...each(flying, POS_T),
    ...each(gearDrops, POS),
    ...each(corpses, ['x', 'feet', 'age']),
  ];
}

/** Each tracked object's values as of the last step (by field). */
let before = new Map<object, Map<string, number>>();

/** Note where everything is, just before a step moves it. */
export function noteStep(): void {
  before = new Map();
  for (const [o, fields] of tracked()) {
    const vals = new Map<string, number>();
    for (const k of fields) if (typeof o[k] === 'number') vals.set(k, o[k]);
    before.set(o, vals);
  }
}

/** Run `draw` with the world blended `alpha` (0..1) of the way from the last
 *  noted step to now, then restore the real values. Anything new since the
 *  note is drawn where it is. */
export function drawBlended(alpha: number, draw: () => void): void {
  const real: [Record<string, number>, string, number][] = [];
  if (alpha < 1) {
    for (const [o, fields] of tracked()) {
      const vals = before.get(o);
      if (!vals) continue;
      for (const k of fields) {
        const was = vals.get(k), now = o[k];
        if (was === undefined || typeof now !== 'number' || Math.abs(now - was) > JUMP) continue;
        real.push([o, k, now]);
        o[k] = was + (now - was) * alpha;
      }
    }
  }
  try {
    draw();
  } finally {
    for (const [o, k, v] of real) o[k] = v;
  }
}
