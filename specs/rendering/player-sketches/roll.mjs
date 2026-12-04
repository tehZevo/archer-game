// His roll (the dodge roll, a Jump mid-Gale Stream): curled into a ball,
// knees to his chest under the chin, the mantle round his back and the front
// arm hugging his shins, eyes squeezed shut. Only the first frame is drawn;
// the others are it turned a quarter turn at a time (anticlockwise: he rolls
// backward, away from his facing), the whole stacked look turning with it,
// hair, hat and all. The ball fills the frame's bottom 20 rows, and turns
// about its middle on a 36px square (W, H) centred on it.
import { rle } from './png.mjs';
import { blink, HEAD, PAL } from './big.mjs';
export { PAL };

/** Where the head sits (from its idle place): low in the frame, over the ball. */
export const HEAD_AT = [0, 5];
/** The body from the shoulders down, curled up: the mantle round his back
 *  (our left), his seat and boots at the bottom, his knees drawn up under
 *  the chin with the scarf knot between them. */
export const BODY = [
  '3. 3Q 16.',
  '2. Q 2c Q 16.',
  '. Q 2c C Q 16.',
  '. Q 2c C Q 16.',
  'Q 3c C Q 16.',
  'Q 3c C Q 12. 2Y 2.',
  'Q 3c C Q 11. Y 3p Y',
  'Q 3c C Q 10. Y 3p P Y',
  'Q 3c C Q 10. Y 3p P Y',
  'Q 4c C Q 9. Y 3p P Y',
  '. Q 3c C Q 2Z 7. Y 3p P Y',
  '. Q 3c C Z r R Z 6. Y 3p P Y',
  '2. Q 3c C Q Z 6. Y 3p P Y',
  '2. Q 4c C Q 5. Y 4p P Y',
  '3. Q 4c C Q Y 4P F 2f F .',
  '4. Q 4c Q P 2p F 4f F .',
  '5. 2Q 2c Q 2P F 5f F .',
  '7. 2Q Y 2P F 5f F 2.',
  '9. 2Y 7F 4.',
].map(rle).map((r) => r.padEnd(22, '.'));
/** The arms: the front one hugging his shins, its hand round them; the
 *  back one hidden behind him but for its hand on the far shin. */
export const FRONT = [10, 20, ['D 5s 2D .', 'D p 3s S s D', '. D 3S D S D', '5. 2D .'].map(rle)];
export const BACK = [16, 17, ['. 2D', 'D s S D', '. 2D .'].map(rle)];

export const ROLL = {
  body: [-1, 9, BODY], back: BACK, front: FRONT, head: HEAD_AT,
  hands: [[17, 18], [16, 21]],
};

/** The 36px square the ball turns on: the frame's top-left sits at (OX, OY). */
export const W = 36, H = 36, OX = 8, OY = 1;
export function stackSquare(layers) {
  const out = Array.from({ length: H }, () => Array(W).fill('.'));
  for (const [lx, ly, rows] of layers) rows.forEach((r, y) => [...r].forEach((ch, x) => {
    const X = lx + x + OX, Y = ly + y + OY;
    if (ch !== '.' && X >= 0 && Y >= 0 && X < W && Y < H) out[Y][X] = ch;
  }));
  return out.map((r) => r.join(''));
}
/** A square grid turned a quarter turn anticlockwise (whole pixels, nothing lost). */
export const quarterTurn = (g) => g.map((_, y) => g.map((r) => r[r.length - 1 - y]).join(''));

const first = stackSquare([ROLL.back, ROLL.body, [...HEAD_AT, blink(HEAD)], ROLL.front]);
export const FRAMES = [first, quarterTurn(first), quarterTurn(quarterTurn(first)), quarterTurn(quarterTurn(quarterTurn(first)))];
export const MS = FRAMES.map(() => 1000 / 12); // 12fps, as today's
export const NAME = 'Roll (male)';
