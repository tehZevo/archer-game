// Her shot and spin, as his (shoot.mjs) on her body: her arms sit two rows
// lower and a pixel further in at each shoulder. Her hair trails a pixel
// behind on the recoil and settles on the follow-through.
import { poke } from './png.mjs';
import { body, HAIR_BACK, HAIR_FRONT, HEAD_DY, HEAD_F, LASHES, lower, OX, PAL, stack, SWAY, W, H } from './fem.mjs';
import { fist, reach, SHOT as HIS } from './shoot.mjs';
export { PAL, OX, W, H };
export { OY } from './fem.mjs';

/** His arm [x, y, len] moved onto her shoulders. */
const hers = ([x, y, len], dx) => [x + dx, y + 2, len];

// Her spin legs below the skirt: the knees pulled up ahead, the boots tucked under them.
const TUCK = [
  '......YppppppY......',
  '......YYYYYYFffF....',
  '...........FffffF...',
  '...........FFFFF....',
];

// `lag` as her idle's: 1 trails the hair a pixel behind her
export const SHOT = HIS.map(({ back, front, flare }, i) => ({ back: hers(back, -1), front: hers(front, 1), flare, lag: i === 1 ? 1 : 0 }));
export const SPIN = [{ ...SHOT[2], legs: TUCK }];

/** A frame's layers, as his: the body from the scarf down, the arms, the
 *  fists, and her hair (front and back) at its lag. */
export function layers({ back, front, flare, lag, legs }) {
  let b = body(1);
  if (flare) b = poke(b, SWAY);
  if (legs) b = [...b.slice(0, 24), ...legs];
  return {
    body: [0, 17, b.slice(17)],
    back: [back[0], back[1], reach(back[2])],
    front: [front[0], front[1], reach(front[2], true)],
    hands: [fist(back), fist(front)],
    lag,
  };
}
const draw = (o) => {
  const l = layers(o);
  return stack([lower(HAIR_BACK[l.lag]), l.back, l.body, [0, HEAD_DY, poke(HEAD_F, LASHES)], lower(HAIR_FRONT[l.lag]), l.front]);
};
export const FRAMES = [...SHOT, ...SPIN].map(draw);
export const MS = [100, 120, 300, 600]; // as his
export const NAME = 'Shoot, spin (female)';
