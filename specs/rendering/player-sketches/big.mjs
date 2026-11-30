// A+B with a bigger head (rows 1-16) for emotes: 2x3 eyes, a free row above
// the brows, a 2-row mouth. The body loses its mantle row and most of the leg.
import { poke, rle } from './png.mjs';
import { PAL as AB } from './ab.mjs';

export const PAL = { ...AB, w: '#ffffff', M: '#b8323a', u: '#f0a49a', t: '#8fd0ff', G: '#7a6a9a' };

export const BASE = [
  '20.',
  '7. 6o 7.',
  '5. 2o 6h 2o 5.',
  '4. o 2h 3i 5h o 4.',
  '3. o 2h 2i 8h o 3.',
  '2. o h H 12h o 2.',
  '2. o h H 12h o 2.',
  '2. o h H 6h 5s h o 2.', // fringe
  '2. o h H 3h 9s o 2.', // forehead (room for raised brows)
  '2. o h H h 2s 3H 2s 2H 2s o 2.', // brows
  '2. o h S 4s 2o 2s 2o 2s o 2.', // eyes: lashes
  '2. o S s S 3s E e 2s E e 2s o 2.', // iris, pupil
  '2. o h S 4s w E 2s w E 3s o 1.', // white, iris; nose
  '3. o S 12s o 2.',
  '3. o S 6s 2S 4s o 2.', // mouth (2 rows)
  '4. o S 10s o 3.',
  '5. o 2S 6s S o 4.', // chin
  '4. Z R 8r R Z 4.', // scarf
  '3. Q c Z 8r Z c Q 3.',
  '. Z R Q 3c C 4v C 3c Q 3.', // mantle
  '. Z r D 2p X 6v X 2p D 3.', // bracers
  '2. Z D 2s Y 2n y 3n Y 2s D 3.', // belt
  '3. D 2S X 6V X 2S D 3.', // hands
  '3. 3D 8X 3D 3.', // hem
  '5. Y p P p Y p P p Y 6.',
  '5. F 3f F 3f F 6.',
  '5. F 4f F 4f F 4.',
  '5. 5F . 5F 4.',
].map(rle);

const sway = (g) => poke(g, [[20, 0, 'ZR.'], [21, 0, 'Z..']]);
const blink = (g) => poke(g, [[10, 9, 'ss'], [10, 13, 'ss'], [11, 9, 'oo'], [11, 13, 'oo'], [12, 9, 'ss'], [12, 13, 'ss']]);

/** Turn the body a pixel toward (dx = -1) or away from (dx = 1) the viewer:
 *  the head and the torso's outline stay, everything on the torso's front
 *  (scarf drape, the mantle's opening, the buckle) slides dx, and the whole
 *  of both arms, elbow to hand, slides with it. */
function turn(g, dx) {
  const shift = (r, from, to) => {
    const seg = r.slice(from, to + 1);
    const moved = dx > 0 ? seg[0] + seg.slice(0, -1) : seg.slice(1) + seg[seg.length - 1];
    return r.slice(0, from) + moved + r.slice(to + 1);
  };
  const f = g.slice();
  f[18] = shift(f[18], 5, 14);
  f[19] = shift(f[19], 7, 12);
  f[21] = shift(f[21], 7, 12);
  const ARM_ROWS = { 20: ['Dpp', 'ppD'], 21: ['Dss', 'ssD'], 22: ['DSS', 'SSD'], 23: ['DDD', 'DDD'] };
  for (const y of Object.keys(ARM_ROWS)) f[y] = f[y].slice(0, 3) + '...' + f[y].slice(6, 14) + '...' + f[y].slice(17);
  const cells = [];
  for (const [y, [back, front]] of Object.entries(ARM_ROWS)) {
    const row = +y, b = 3 + dx, fr = 14 + dx;
    cells.push([row, b, back], [row, fr, front]);
    if (row !== 23) { // their inner edge, now off the torso's outline
      if (b + 3 !== 6) cells.push([row, b + 3, 'D']);
      if (fr - 1 !== 13) cells.push([row, fr - 1, 'D']);
    }
  }
  return poke(f, cells);
}

const LEFT = turn(BASE, -1), RIGHT = turn(BASE, 1);
export const FRAMES = [LEFT, BASE, sway(RIGHT), sway(BASE), LEFT, BASE, RIGHT, blink(BASE)];
export const MS = FRAMES.map(() => 600);
export const NAME = 'Big head — idle';
