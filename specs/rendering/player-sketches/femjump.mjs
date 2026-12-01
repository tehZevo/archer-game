// Her jump (one frame) and fall (two, at 7fps), as his (jump.mjs): on the
// jump her hair hangs as it does standing; on the fall the air lifts it,
// shorter and flared out behind her, the two frames waving it, and her skirt
// and scarf tail flare up too. Her legs show only below the skirt.
import { poke, rle } from './png.mjs';
import { BACK_ARM, body, FRONT_ARM, HAIR_BACK, HAIR_FRONT, hairPair, HEAD_DY, HEAD_F, LASHES, lower, OX, PAL, stack, W, H } from './fem.mjs';
import { swingArm } from './walk.mjs';
export { PAL, OX, W, H };
export { OY } from './fem.mjs';

// Legs below the skirt (rows 24-27), facing right: his, less the hips.
const LEGS = {
  // the far knee tucked up ahead, the near leg trailing down behind
  jump: [
    '....YpppY.YPPPPY....',
    '....YppY...FfffF....',
    '...FffF....FFFFF....',
    '...FFFFF............',
  ],
  // both legs hanging apart, toes dropped
  fall: [
    '.....YppY.YPPY......',
    '.....YppY.YPPY......',
    '....FfffF.FfffF.....',
    '.....FFFF..FFFF.....',
  ],
};

// The scarf tail (rows 20-21 at our left) blown up past her cheek, in two flaps.
const TAIL_OFF = [[20, 1, '..'], [21, 2, '.']];
const FLAPS = [
  [...TAIL_OFF, [15, 1, 'ZZ'], [16, 1, 'RRZ'], [17, 1, 'ZRRR'], [18, 1, 'ZZ']],
  [...TAIL_OFF, [14, 1, 'Z'], [15, 1, 'RZ'], [16, 1, 'RRZ'], [17, 1, 'ZRRR'], [18, 2, 'Z']],
];
// The skirt lifting in the rushing air, flaring wider each flap.
const SKIRTS = [['4. X 10V X 4.', '4. 12X 4.'], ['5. X 8V X 5.', '4. 12X 4.']].map((rows) => rows.map(rle));

/** A pose's body layer (no arms, from the scarf, or the flap, down) as [x, y, rows]. */
function poseBody(legs, { flap, skirt } = {}) {
  let g = poke(body(0), flap ?? []);
  if (skirt) g = g.map((r, y) => (y === 22 || y === 23 ? skirt[y - 22] : r));
  const top = flap ? 14 : 17;
  return [0, top, [...g.slice(top, 24), ...legs]];
}
// The fall's hair: shorter and flared out, the two frames waving it.
const LIFTED = [
  hairPair({ bottom: 15, flare: 5 }, { lockTo: 15 }),
  hairPair({ bottom: 16, flare: 6 }, { lockTo: 16 }),
];
export const JUMP = [{ body: poseBody(LEGS.jump), swing: 2, hair: { back: HAIR_BACK[0], front: HAIR_FRONT[0] } }];
export const FALL = [0, 1].map((i) => ({ body: poseBody(LEGS.fall, { flap: FLAPS[i], skirt: SKIRTS[i] }), swing: 1, hair: LIFTED[i] }));

const draw = ({ body: b, swing, hair }) => stack([
  lower(hair.back), swingArm(BACK_ARM, -swing), b, [0, HEAD_DY, poke(HEAD_F, LASHES)], lower(hair.front), swingArm(FRONT_ARM, swing),
]);
export const FRAMES = [...JUMP, ...FALL].map(draw);
export const MS = [600, 143, 143]; // as his
export const NAME = 'Jump, fall (female)';
