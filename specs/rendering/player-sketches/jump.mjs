// His jump (one frame) and fall (two, at 7fps), as today's sprite: the jump
// tucks the leading knee and trails the other leg; the fall lets both legs
// dangle apart and the scarf tail flap up in the rushing air.
import { poke } from './png.mjs';
import { BACK_ARM, body, FRONT_ARM, HEAD, PAL } from './big.mjs';
import { swingArm } from './walk.mjs';
export { PAL };

function stack(layers) {
  const out = Array.from({ length: 28 }, () => Array(20).fill('.'));
  for (const [lx, ly, rows] of layers) rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') out[ly + y][lx + x] = ch; }));
  return out.map((r) => r.join(''));
}

// Legs, facing right (rows 23-27): the near leg lit, the far one darker.
const LEGS = {
  // the jump: the far knee tucked up ahead, the near leg trailing down behind
  jump: [
    '.....YpppYPPPPY.....',
    '....YpppY.YPPPPY....',
    '....YppY...FfffF....',
    '...FffF....FFFFF....',
    '...FFFFF............',
  ],
  // the fall: both legs hanging apart, toes dropped
  fall: [
    '.....YpppYPPPY......',
    '....YpppY.YPPPY.....',
    '....YpppY.YPPPY.....',
    '....FfffF.FfffF.....',
    '.....FFFF..FFFF.....',
  ],
};

// The scarf tail blown up off the shoulder, in two flaps: the idle's tail
// (rows 17-19 at our left) cleared, and drawn rising past his cheek.
const TAIL_OFF = [[17, 1, '..'], [18, 1, '..'], [19, 2, '.']];
const FLAPS = [
  [...TAIL_OFF, [13, 0, 'ZZ'], [14, 0, 'RRZ'], [15, 0, 'ZRRR'], [16, 0, 'ZZ']],
  [...TAIL_OFF, [12, 0, 'Z'], [13, 0, 'RZ'], [14, 0, 'RRZ'], [15, 0, 'ZRRR'], [16, 1, 'Z']],
];

/** A pose's body layer (no arms, from the scarf down) as [x, y, rows]. Rows
 *  above 15 come along for the scarf's flap. */
function poseBody(legs, flap) {
  const g = poke(body(0), flap ?? []);
  const top = flap ? 12 : 15;
  return [0, top, [...g.slice(top, 23), ...legs]];
}
// `swing` as the walk's: the near arm forward, the far one back.
const POSES = {
  jump: [{ body: poseBody(LEGS.jump), swing: 2 }],
  fall: FLAPS.map((f) => ({ body: poseBody(LEGS.fall, f), swing: 1 })),
};
export const JUMP = POSES.jump, FALL = POSES.fall;

const draw = ({ body: b, swing }) => stack([swingArm(BACK_ARM, -swing), b, [0, 0, HEAD], swingArm(FRONT_ARM, swing)]);
export const FRAMES = [...JUMP, ...FALL].map(draw);
export const MS = [600, 143, 143]; // jump held; fall at 7fps
export const NAME = 'Jump, fall (male)';
