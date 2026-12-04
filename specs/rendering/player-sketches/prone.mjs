// His sit and prone. Sitting (on a chair or a town bench), the thighs rest
// level on the seat and the shins hang off its front edge; he breathes
// slowly, the upper body sinking a pixel on the out-breath, his hands in his
// lap. Prone (holding Down on the ground) he lies flat on his belly, his head
// propped up on his fists at the front, his legs out behind. Prone reaches
// past the frame, so both are drawn on a wider canvas (OX, OY).
import { rle, sink } from './png.mjs';
import { BACK_ARM, body, FRONT_ARM, HEAD, PAL } from './big.mjs';
import { swingArm } from './walk.mjs';
export { PAL };

/* ---- sit ----
   The frame's bottom four rows hang below the seat (chairs lift the archer
   by the seat's height less four), so the thighs end on row 23. */
const SIT_LEGS = [ // rows 22-27: the hem over the lap, a thigh out level, the shin and boot hanging
  '......XXXXXXXXYYYY..',
  '.....YppppppppppppY.',
  '.....YYYYYYYYYYpppY.',
  '.............FfffF..',
  '.............FffffF.',
  '.............FFFFFF.',
];
/** The body from the scarf to the belt, then the lap and legs; `low`, the
 *  torso a pixel lower (breathing out), its shirt a row shorter. */
function sitBody(low) {
  const torso = body(0).slice(0, 22);
  return [0, 15, [...(low ? sink(torso, 21) : torso).slice(15), ...SIT_LEGS]];
}
const down = ([x, y, rows], dy) => [x, y + dy, rows];
// the hands forward, resting on the thigh
const SIT_SWING = 3;
export const SIT = [0, 1].map((dy) => ({
  body: sitBody(dy === 1), head: [0, dy],
  back: down(swingArm(BACK_ARM, SIT_SWING), dy), front: down(swingArm(FRONT_ARM, SIT_SWING), dy),
  hands: [[14 + SIT_SWING, 21 + dy], [5 + SIT_SWING, 21 + dy]],
}));

/* ---- prone ----
   On his belly, flat on the ground: the mantle over his back, the belt and trousers behind,
   the boots at the far end, toes down. The head is propped up at the front
   on his fists, the near elbow on the ground. */
const PRONE_BODY = [-8, 19, [ // rows 19-27, from x -8
  '...............ZrrZ.....',
  '.........QQQQQQZRrZ.....',
  '.......QQcccccccQZZ.....',
  '.F...QQccccccCcccQ......',
  'FfFYYQcccccccCCcccQ.....',
  'FfFpYYQQQQQQQQQQQQQX....',
  'FfFppppPYnnynnXvvvvvX...',
  'FfFppppPPPPPPPXVVVVVX...',
  'FFF.FFFFYYYYYYYXXXXXX...', // the belly flat on the ground, level with the boots
]];
const rows = ([x, y, r]) => [x, y, r.map(rle)];
const PRONE_ARMS = {
  back: [17, 22, ['.DD.', 'DssD', 'DSSD', '.DD.']], // the far fist beside the near one, under the chin
  front: [10, 22, ['5. 2D .', '4. D 2s D', '3. Y p S s D', '2. Y p Y 2D .', '. Y p Y 4.', '4Y 4.']], // the near forearm up from its elbow on the ground, the fist under the chin
};
export const PRONE = { body: PRONE_BODY, back: PRONE_ARMS.back, front: rows(PRONE_ARMS.front), head: [7, 8], hands: [[18, 23], [15, 23]] };

/** Drawn on a canvas wide enough for prone: the frame's top-left at (OX, OY). */
export const W = 36, H = 28, OX = 8, OY = 0;
export function stackWide(layers) {
  const out = Array.from({ length: H }, () => Array(W).fill('.'));
  for (const [lx, ly, rows] of layers) rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const X = lx + x + OX, Y = ly + y + OY;
    if (ch !== '.' && X >= 0 && Y >= 0 && X < W && Y < H) out[Y][X] = ch;
  }));
  return out.map((r) => r.join(''));
}
const draw = ({ body: b, back, front, head }) => stackWide([back, b, [...head, HEAD], front]);
export const FRAMES = [...SIT, PRONE].map(draw);
export const MS = [833, 833, 1000]; // sitting breathes at 1.2fps, as today's
export const NAME = 'Sit, prone (male)';
