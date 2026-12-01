// Her walk: his steps (walk.mjs) on her body, at the same pace: passing, a
// stride, passing, the other stride. Her legs show only below the skirt
// (rows 24-27), so each step is four rows of them: his, less the hips. The arms lean from
// fixed shoulders like his; her hair trails a pixel behind on the strides
// and settles as she passes, so it bounces with each step.
import { poke } from './png.mjs';
import { BACK_ARM, body, FRONT_ARM, HAIR_BACK, HAIR_FRONT, HEAD_DY, HEAD_F, LASHES, lower, OX, PAL, stack, SWAY, W, H } from './fem.mjs';
import { swingArm } from './walk.mjs';
export { PAL, OX, W, H };
export { OY } from './fem.mjs';

// Legs below the skirt, facing right: the near leg lit, the far one darker.
const LEGS = {
  // passing: the legs together under her, the back foot trailing a little
  passOne: [
    '.....YpPpPpPY.......',
    '.....YpPpPpY........',
    '....FfffffF.........',
    '....FFFFFFFF........',
  ],
  // the stride: the far leg planted ahead, the near one kicked up behind
  strideFar: [
    '....YpPpYYPPPY......',
    '...FYpPY..YPPY......',
    '...FFFF...FfffF.....',
    '..........FFFFFF....',
  ],
  // passing: the legs crossing under her, the near foot just lifting behind
  passTwo: [
    '......YpPYPPY.......',
    '.....FfYpPYPY.......',
    '.....FFFFfffF.......',
    '........FFFFFF......',
  ],
  // the other stride: near leg planted ahead, far leg kicked up behind
  strideNear: [
    '....YPPPYYpPpY......',
    '...FYPPY..YpPY......',
    '...FFFF...FfffF.....',
    '..........FFFFFF....',
  ],
};

/** A step's body layer (no arms, from the scarf down) as [x, y, rows]. */
function stepBody(legs, { flare = false } = {}) {
  const g = flare ? poke(body(0), SWAY) : body(0);
  return [0, 17, [...g.slice(17, 24), ...legs]];
}
// `swing` as his; `lag` is how far her hair trails (as in her idle: 1 is a
// pixel behind her).
const STEPS = [
  [LEGS.passOne, { swing: 0, lag: 0 }],
  [LEGS.strideFar, { swing: 2, lag: 1, flare: true }],
  [LEGS.passTwo, { swing: 0, lag: 0, flare: true }],
  [LEGS.strideNear, { swing: -2, lag: 1 }],
];
/** Each step's layers: its body, how far the arms swing, how far the hair trails. */
export const WALK = STEPS.map(([legs, o]) => ({ body: stepBody(legs, o), swing: o.swing, lag: o.lag }));

export const FRAMES = WALK.map(({ body: b, swing, lag }) => stack([
  lower(HAIR_BACK[lag]), swingArm(BACK_ARM, -swing), b, [0, HEAD_DY, poke(HEAD_F, LASHES)], lower(HAIR_FRONT[lag]), swingArm(FRONT_ARM, swing),
]));
export const MS = FRAMES.map(() => 225); // as his
export const NAME = 'Walk (female)';
