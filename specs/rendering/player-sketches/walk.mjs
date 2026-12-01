// His walk: four steps after MapleStory's (passing, a stride, passing, the
// other stride) at 225ms a frame (its 180ms, slowed). The head holds still; the
// frames swap the legs (rows 23-27) and swing the arms wide.
import { poke } from './png.mjs';
import { BACK_ARM, body, FRONT_ARM, HEAD, PAL, sway } from './big.mjs';
export { PAL };

function stack(layers) {
  const out = Array.from({ length: 28 }, () => Array(20).fill('.'));
  for (const [lx, ly, rows] of layers) rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') out[ly + y][lx + x] = ch; }));
  return out.map((r) => r.join(''));
}

// Legs, facing right (toes to our right). The near leg (our left at the
// hip) is lit, the far one darker, so the two strides read apart.
const LEGS = {
  // passing: the legs together under him, the back foot trailing a little
  passOne: [
    '.....YpppYpppY......',
    '.....YpPpPpPY.......',
    '.....YpPpPpY........',
    '....FfffffF.........',
    '....FFFFFFFF........',
  ],
  // the stride: the far leg planted straight ahead, the near one kicked up
  // behind, its foot raised
  strideFar: [
    '.....YpppYPPPY......',
    '....YpPpYYPPPY......',
    '...FYpPY..YPPY......',
    '...FFFF...FfffF.....',
    '..........FFFFFF....',
  ],
  // passing: the legs crossing under him, the near foot just lifting behind
  passTwo: [
    '.....YpppYPPPY......',
    '......YpPYPPY.......',
    '.....FfYpPYPY.......',
    '.....FFFFfffF.......',
    '........FFFFFF......',
  ],
  // the other stride: near leg planted ahead, far leg kicked up behind
  strideNear: [
    '.....YPPPYpppY......',
    '....YPPPYYpPpY......',
    '...FYPPY..YpPY......',
    '...FFFF...FfffF.....',
    '..........FFFFFF....',
  ],
};

// The shirt's back edge, a pixel further back than the idle's (where his back
// arm always covers it): with the arm swinging it shows, under the mantle.
const SHIRT = { 18: '.Zr...XvvvvRZvX.....', 19: '..Z...YnnnynnnY.....', 20: '......XVVVVVVVX.....', 21: '......XVVVVVVVX.....', 22: '......XXXXXXXXX.....' };

/** A step's body layer (no arms, from the scarf down) as [x, y, rows]: the
 *  legs, and the scarf tail flying out on `flare`. */
function stepBody(legs, { flare = false } = {}) {
  let g = body(0).map((r, y) => SHIRT[y] ?? r);
  if (flare) g = sway(g);
  return [0, 15, [...g.slice(15, 23), ...legs]];
}
// Like MapleStory's walk: passing (legs together, knees bent), a stride
// (one leg planted ahead, the other kicked up behind), passing (legs
// crossing), the other stride. The arms swing opposite
// the legs: `swing` moves the near (front) arm's hand forward and the far
// one's back, the shoulders staying put; they hang straight as the legs pass.
const STEPS = [
  [LEGS.passOne, { swing: 0 }],
  [LEGS.strideFar, { swing: 2, flare: true }],
  [LEGS.passTwo, { swing: 0, flare: true }],
  [LEGS.strideNear, { swing: -2 }],
];
/** Each step's layers: its body and how far the arms swing. */
export const WALK = STEPS.map(([legs, o]) => ({ body: stepBody(legs, o), swing: o.swing }));

/** An arm [x, y, rows] swung `s` px (+ toward her front): the shoulder stays
 *  put and the arm leans, the forearm half as far, the hand the whole way. */
export function swingArm([x, y, rows], s) {
  const offs = rows.map((_, i) => (i === 0 ? 0 : i === 1 ? Math.trunc(s / 2) : s));
  const lo = Math.min(0, ...offs), w = rows[0].length + Math.abs(s);
  return [x + lo, y, rows.map((r, i) => ('.'.repeat(offs[i] - lo) + r).padEnd(w, '.'))];
}

export const FRAMES = WALK.map(({ body: b, swing }) => stack([swingArm(BACK_ARM, -swing), b, [0, 0, HEAD], swingArm(FRONT_ARM, swing)]));
export const MS = FRAMES.map(() => 225); // MapleStory's 180ms a frame, slowed 20%
export const NAME = 'Walk (male)';
