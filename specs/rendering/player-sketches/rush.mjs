// His rush (Rush Toss's slide) and dive (Talon Dive), two frames each,
// drawn on a bigger canvas than the frame (OX, OY) as the dive's foot reaches past it.
import { poke } from './png.mjs';
import { BACK_ARM, body, FRONT_ARM, HEAD, PAL } from './big.mjs';
import { swingArm } from './walk.mjs';
export { PAL };

/* ---- rush: crouched low and leaning into the slide ----
   The head and torso drop 2px and lean a pixel forward over a wide crouch
   (the front knee bent ahead, the back leg stretched out behind), the arms
   swept back, the scarf tail streaming out behind. */
const LEAN = [2, 2];
const RUSH_LEGS = [ // rows 25-27, before the lean
  '.....YpppYPPPPY.....',
  '...YpppY....YPPPY...',
  '..FffF......FfffFF..',
];
// The idle's scarf tail (hanging off the neck on our left) taken off, and
// streamed out level behind instead, fluttering between two frames.
const TAIL_OFF = [[16, 2, '.'], [17, 1, '..'], [18, 1, '..'], [19, 2, '.']];
const TAILS = [
  [[15, 0, 'ZRR'], [16, 0, 'ZZ']],
  [[15, 0, '.ZR'], [16, 0, 'ZR']],
];
/** The rush's body layer: the torso (scarf to hem) turned toward the slide,
 *  leaning forward and down by LEAN, over the crouch. */
function rushBody(tail) {
  const torso = poke(body(1), [...TAIL_OFF, ...tail]).slice(15, 23);
  return [LEAN[0], 15 + LEAN[1], [...torso, ...RUSH_LEGS]];
}
/** Moved by the lean. */
const lean = ([x, y, rows]) => [x + LEAN[0], y + LEAN[1], rows];
/** An arm [x, y, rows] swung `s` px (swingArm), and where its hand is: two
 *  px wide, three rows down, moved with the swing. */
export const arm = (a, s) => ({ cel: swingArm(a, s), hand: [a[0] + 1 + s, a[1] + 3] });
/** A pose's arms swung `back` and `front` px, then moved by `[dx, dy]`. */
export function arms(BACK, FRONT, back, front, [dx, dy]) {
  const b = arm(BACK, back), f = arm(FRONT, front), mv = ([x, y, r]) => [x + dx, y + dy, r];
  return { back: mv(b.cel), front: mv(f.cel), hands: [[b.hand[0] + dx, b.hand[1] + dy], [f.hand[0] + dx, f.hand[1] + dy]] };
}
// `swing` as the walk's: both arms swept back behind the slide
export const RUSH = TAILS.map((t) => ({ body: rushBody(t), ...arms(BACK_ARM, FRONT_ARM, 2, -3, LEAN), head: LEAN }));

/* ---- dive: Talon Dive strikes feet first, like a hawk's talons ----
   The head stays upright over a body leaning back, the near leg kicked out
   down and ahead, the far knee tucked, the arms flung up behind, and the
   scarf tail flapping up in the rushing air (two frames, as the fall's). */
const KICK = [ // rows 23-30: the hips, the tucked far knee, the near leg kicked out
  '.....YpppYPPPPY.....',
  '.....YppppYPPPPY....',
  '......YppppYFfffF...',
  '.......YppppYFFFF...',
  '........YppppY......',
  '.........FfffffF....',
  '.........FffffffF...',
  '..........FFFFFF....',
];
const TAIL_UP = [[17, 1, '..'], [18, 1, '..'], [19, 2, '.']];
const FLAPS = [
  [...TAIL_UP, [13, 0, 'ZZ'], [14, 0, 'RRZ'], [15, 0, 'ZRRR'], [16, 0, 'ZZ']],
  [...TAIL_UP, [12, 0, 'Z'], [13, 0, 'RZ'], [14, 0, 'RRZ'], [15, 0, 'ZRRR'], [16, 1, 'Z']],
];
/** Leaning back: the rows above the belt a pixel behind the hips. */
const leanBack = (g) => g.map((r, y) => (y < 19 ? r.slice(1) + '.' : r));
// Airborne, the whole pose sits RISE px up so the kicked foot stays in the frame.
const RISE = 3;
const diveBody = (flap) => [0, 12 - RISE, [...leanBack(poke(body(0), flap)).slice(12, 23), ...KICK]];
// the head two pixels behind, over the leaning torso
// the arms a pixel behind with the lean, and up with the rise
export const DIVE = FLAPS.map((f) => ({ body: diveBody(f), ...arms(BACK_ARM, FRONT_ARM, 2, -2, [-1, -RISE]), head: [-2, -RISE] }));

// a bigger canvas: the dive reaches past the frame
export const W = 36, H = 36, OX = 8, OY = 8;
export function stackBig(layers) {
  const out = Array.from({ length: H }, () => Array(W).fill('.'));
  for (const [lx, ly, rows] of layers) rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const X = lx + x + OX, Y = ly + y + OY;
    if (ch !== '.' && X >= 0 && Y >= 0 && X < W && Y < H) out[Y][X] = ch;
  }));
  return out.map((r) => r.join(''));
}
const draw = ({ body: b, back, front, head }) => stackBig([back, b, [...head, HEAD], front]);

export const FRAMES = [...RUSH, ...DIVE].map(draw);
export const MS = [125, 125, 100, 100]; // 8fps, as today's; the dive 10fps
export const NAME = 'Rush, dive (male)';
