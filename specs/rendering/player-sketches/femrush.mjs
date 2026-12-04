// Her rush and dive, as his (rush.mjs) on her body: her legs show only
// below the skirt, her hair trails behind on the slide and lifts, flared
// out, on the dive (as on her fall).
import { poke } from './png.mjs';
import { BACK_ARM, body, FRONT_ARM, HAIR_BACK, HAIR_FRONT, hairPair, HEAD_DY, HEAD_F, LASHES, PAL } from './fem.mjs';
import { arms, stackBig, W, H, OX, OY } from './rush.mjs';
export { PAL, W, H, OX, OY };

/* ---- rush: crouched low, leaning into the slide ---- */
const LEAN = [2, 2];
const RUSH_LEGS = [ // rows 24-25 below the skirt, before the lean
  '...YppY.....YPPY....',
  '.FffF.......FfffFF..',
];
// her idle's scarf tail taken off and streamed out level behind, in two flutters
const TAIL_OFF = [[18, 3, '.'], [19, 2, '..'], [20, 1, '..'], [21, 2, '.']];
const TAILS = [
  [[17, 1, 'ZRR'], [18, 1, 'ZZ']],
  [[17, 1, '.ZR'], [18, 1, 'ZR']],
];
const rushBody = (tail) => [LEAN[0], 17 + LEAN[1], [...poke(body(1), [...TAIL_OFF, ...tail]).slice(17, 24), ...RUSH_LEGS]];
export const RUSH = TAILS.map((t) => ({
  body: rushBody(t), ...arms(BACK_ARM, FRONT_ARM, 2, -3, LEAN), head: LEAN,
  hair: { back: HAIR_BACK[1], front: HAIR_FRONT[1] }, // trailing a pixel behind
}));

/* ---- dive: feet first, leaning back, the hair lifted ---- */
const RISE = 3;
const KICK = [ // rows 24-30 below the skirt: the tucked far knee, the near leg kicked out
  '.....YppppYPPPPY....',
  '......YppppYFfffF...',
  '.......YppppYFFFF...',
  '........YppppY......',
  '.........FfffffF....',
  '.........FffffffF...',
  '..........FFFFFF....',
];
const TAIL_UP = [[20, 1, '..'], [21, 2, '.']];
const FLAPS = [
  [...TAIL_UP, [15, 1, 'ZZ'], [16, 1, 'RRZ'], [17, 1, 'ZRRR'], [18, 1, 'ZZ']],
  [...TAIL_UP, [14, 1, 'Z'], [15, 1, 'RZ'], [16, 1, 'RRZ'], [17, 1, 'ZRRR'], [18, 2, 'Z']],
];
const leanBack = (g) => g.map((r, y) => (y < 22 ? r.slice(1) + '.' : r));
const diveBody = (flap) => [0, 14 - RISE, [...leanBack(poke(body(0), flap)).slice(14, 24), ...KICK]];
const LIFTED = [hairPair({ bottom: 15, flare: 5 }, { lockTo: 15 }), hairPair({ bottom: 16, flare: 6 }, { lockTo: 16 })];
export const DIVE = FLAPS.map((f, i) => ({
  body: diveBody(f), ...arms(BACK_ARM, FRONT_ARM, 2, -2, [-1, -RISE]), head: [-2, -RISE],
  hair: LIFTED[i],
}));

/** A layer drawn with the head (her head and hair rows sit at the sketch's
 *  HEAD_DY), moved by the pose's head offset. */
const withHead = ([x, y, rows], [dx, dy]) => [x + dx, y + HEAD_DY + dy, rows];
const draw = ({ body: b, back, front, head, hair }) => stackBig([
  withHead(hair.back, head), back, b, withHead([0, 0, poke(HEAD_F, LASHES)], head), withHead(hair.front, head), front,
]);
export const FRAMES = [...RUSH, ...DIVE].map(draw);
export const MS = [125, 125, 100, 100]; // as his
export const NAME = 'Rush, dive (female)';
