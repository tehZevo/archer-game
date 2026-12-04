// Her sit and prone, as his (prone.mjs) on her body. Sitting, her skirt
// drapes over her lap and her legs show only below it; her hair hangs as at
// rest and sinks with her on the out-breath. Prone, her body is his (the
// mantle over her back) and her hair falls short behind her head onto it.
import { poke, sink } from './png.mjs';
import { BACK_ARM, body, FRONT_ARM, HAIR_BACK, HAIR_FRONT, hairPair, HEAD_DY, HEAD_F, LASHES, PAL } from './fem.mjs';
import { swingArm } from './walk.mjs';
import { PRONE as HIS_PRONE, stackWide, W, H, OX, OY } from './prone.mjs';
export { PAL, W, H, OX, OY };

/* ---- sit ---- */
const SIT_LEGS = [ // rows 22-27: the skirt over her lap, a thigh out level past it, the shin and boot hanging
  '.....XVVVVVVVVXYYY..',
  '....XXXXXXXXXXXpppY.',
  '..............YpppY.',
  '..............FfffF.',
  '..............FffffF',
  '..............FFFFFF',
];
function sitBody(low) {
  const torso = body(0).slice(0, 22);
  return [0, 17, [...(low ? sink(torso, 20) : torso).slice(17), ...SIT_LEGS]];
}
const down = ([x, y, rows], dy) => [x, y + dy, rows];
const SIT_SWING = 3;
export const SIT = [0, 1].map((dy) => ({
  body: sitBody(dy === 1), head: [0, dy],
  back: down(swingArm(BACK_ARM, SIT_SWING), dy), front: down(swingArm(FRONT_ARM, SIT_SWING), dy),
  hands: [[13 + SIT_SWING, 23 + dy], [6 + SIT_SWING, 23 + dy]],
  hair: { back: HAIR_BACK[0], front: HAIR_FRONT[0] },
}));

/* ---- prone ---- her head where his is (hers sit 2px under his: HEAD_DY + 1) */
export const PRONE = { ...HIS_PRONE, head: [HIS_PRONE.head[0], HIS_PRONE.head[1] - 2], hair: hairPair({ bottom: 15, flare: 5 }, { lockTo: 14 }) };

const withHead = ([x, y, rows], [dx, dy]) => [x + dx, y + HEAD_DY + dy, rows];
const draw = ({ body: b, back, front, head, hair }) => stackWide([
  withHead(hair.back, head), back, b, withHead([0, 0, poke(HEAD_F, LASHES)], head), withHead(hair.front, head), front,
]);
export const FRAMES = [...SIT, PRONE].map(draw);
export const MS = [833, 833, 1000];
export const NAME = 'Sit, prone (female)';
