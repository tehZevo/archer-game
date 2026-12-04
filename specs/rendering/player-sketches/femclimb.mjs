// Her climb, as his (climb.mjs) on her body and 2px lower: from behind, her
// long wavy hair covers the back of her head and falls down her back to
// the skirt, over the body, with only the shoulders, the arms and the
// skirt and legs showing past it.
import { rle } from './png.mjs';
import { PAL } from './fem.mjs';
import { HEAD_REAR, mirror } from './climb.mjs';
export { PAL };

const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const sw = (r) => Math.round(Math.sin(r * 0.55));
/** Her hair from behind (head pixels) as a mask {row: [from, to]}: the
 *  crown puffed a row above the head, the sides over the ears, then hanging
 *  down her back, flaring a little, the ends scalloped. */
const MASK = { 0: [5, 12], 1: [3, 14], 2: [2, 15], 3: [1, 16] };
for (const r of span(4, 15)) MASK[r] = [0, 17];
const ENDS = [0, 1, 2, 1]; // how far each column reaches past row 15, repeating
const LAST = 16;
const on = (r, c) => {
  if (r > 15) return c >= 0 && c <= 17 && r - LAST < ENDS[(c + 4) % 4];
  const m = MASK[r];
  return !!m && c >= m[0] && c <= m[1];
};
/** Shaded: an outline where it meets open air, a shine arcing over the
 *  crown, and wavy strands down the length. */
function px(r, c) {
  if (!on(r, c)) return '.';
  if ([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([y, x]) => !on(y, x))) return 'o';
  if ((r === 1 && c >= 6 && c <= 9) || (r === 2 && c >= 4 && c <= 6) || (r === 3 && c === 3)) return 'i';
  if (r >= 6 && (c - sw(r) + 40) % 4 === 2) return 'H';
  return 'h';
}
const ROWS = span(0, LAST + 1).map((r) => span(0, 17).map((c) => px(r, c)).join(''));
/** Her hair from behind, in head pixels. */
export const HAIR_REAR = [0, 0, ROWS];

/** Her body from behind, from the scarf down, on the first step: the mantle,
 *  a belted waist and the skirt, the near leg (our left) raised. Mostly
 *  under the hair. */
const BODY = [
  '4. Z R 6r R Z 6.', // scarf
  '3. Q 10c Q 5.', // mantle
  '2. Q 2c C 6c C 2c Q 4.',
  '2. 14Q 4.',
  '5. Y 6n Y 7.', // waist
  '4. X 8V X 6.', // skirt
  '3. 12X 5.',
  '5. Y 2p 2Y 2p Y 7.',
  '5. F 2f F Y p P Y 7.', // the raised boot
  '5. 4F F 2f F 7.',
  '9. 4F 7.',
].map(rle);
// his arms, 2px lower with her shoulders
const HIGH = [-1, 9, ['.DD.', 'DssD', 'DSsD', 'YppY', 'YpPY', 'DssD', 'DsSD', 'QccQ', 'QcCQ'].map(rle)];
const LOW = [15, 13, ['.DD.', 'DssD', 'DsSD', 'YppY', 'YPpY', 'QccQ'].map(rle)];
const mirrorAt = ([x, y]) => [17 - x, y];
/** Two cels as one. */
function merge(a, b) {
  const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
  const w = Math.max(a[0] + a[2][0].length, b[0] + b[2][0].length) - x, h = Math.max(a[1] + a[2].length, b[1] + b[2].length) - y;
  const out = Array.from({ length: h }, () => Array(w).fill('.'));
  for (const [cx, cy, rows] of [a, b]) rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') out[cy - y + j][cx - x + i] = ch; }));
  return [x, y, out.map((r) => r.join(''))];
}
// both arms in front: her hair covers her back from shoulder to shoulder
const NONE = [0, 0, ['.']];
const STEP = { body: [0, 17, BODY], back: NONE, front: merge(LOW, HIGH), hands: [[16, 14], [0, 10]], hair: HAIR_REAR };
export const CLIMB = [STEP, {
  body: mirror(STEP.body), back: NONE, front: mirror(STEP.front), hands: STEP.hands.map(mirrorAt), hair: mirror(HAIR_REAR),
}];

export const W = 22, H = 28, OX = 2, OY = 0;
const down = ([x, y, rows]) => [x, y + 2, rows]; // her head sits 2px lower
function stackWide(layers) {
  const out = Array.from({ length: H }, () => Array(W).fill('.'));
  for (const [lx, ly, rows] of layers) rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const X = lx + x + OX, Y = ly + y + OY;
    if (ch !== '.' && X >= 0 && Y >= 0 && X < W && Y < H) out[Y][X] = ch;
  }));
  return out.map((r) => r.join(''));
}
export const FRAMES = CLIMB.map(({ body, back, front, hair }) => stackWide([back, body, down(HEAD_REAR), down(hair), front]));
export const MS = [250, 250]; // as his
export const NAME = 'Climb (female)';
