// A+B: Classic's head (skin, hair, outline) on the Ranger's body and boots,
// slimmer through the torso with 2px arms.
// Idle: breath (upper body sinks a pixel), the scarf tail stirs, a blink.
import { poke, rle, sink } from './png.mjs';

export const PAL = {
  // head (Classic)
  o: '#1b2235', h: '#8a5a34', H: '#5e3a20', i: '#b98450',
  s: '#f2d0a9', S: '#d9a47c', D: '#9a6446', // skin, shadow, outline on the arms
  e: '#1b2235', E: '#3f8fd8', // pupil, iris (recolourable)
  // body (Ranger)
  c: '#5f8240', C: '#46632e', Q: '#26371a', // mantle
  v: '#e0d2aa', V: '#bba882', X: '#6e6048', // shirt
  r: '#c24a3c', R: '#8e3228', Z: '#561c16', // scarf
  p: '#6a5040', P: '#4e3a2e', Y: '#2e2219', // trousers, bracers
  f: '#3e3028', F: '#1c1410', n: '#3a2a20', y: '#d4ac52', // boots, belt
};

const BASE = [
  '20.',
  '8. 4o 8.',
  '6. 2o 4h 2o 6.',
  '5. o 2h 3i 3h o 5.',
  '4. o 2h 2i 6h o 4.',
  '3. o h H 10h o 3.',
  '2. o 2h H 10h o 3.',
  '2. o h H 11h o 3.',
  '2. o h H 5h 4s 2h o 3.', // fringe
  '2. o h H 3h 8s o 3.', // forehead
  '2. o h H 2h 2s 3H s 2H s o 3.', // heavy brows
  '2. o h S 5s e 2s e 2s o 3.', // eyes: pupil...
  '3. o 2S 4s E 2s E 3s o 2.', // ...and iris; nose
  '3. o S 11s o 3.',
  '4. o S 5s 2S 2s o 4.', // mouth, jaw tapering in
  '4. Z R 8r R Z 4.', // scarf round the neck
  '3. Q c Z 8r Z c Q 3.',
  '. Z R Q 12c Q 3.', // mantle over the shoulders
  '. Z R Q 3c C 4v C 3c Q 3.',
  '. Z r D 2p X 6v X 2p D 3.', // forearms in bracers
  '2. Z D 2s Y 2n y 3n Y 2s D 3.', // belt
  '3. D 2S X 6V X 2S D 3.', // hands
  '3. 3D 8X 3D 3.', // straight hem
  '5. Y 3p Y 3p Y 6.',
  '5. Y p P p Y p P p Y 6.',
  '5. F 3f F 3f F 6.',
  '5. F 4f F 4f F 4.',
  '5. 5F . 5F 4.',
].map(rle);

/** The scarf tail curls back on a breath of wind. */
const sway = (g, d = 0) => poke(g, [[19 + d, 0, 'ZR.'], [20 + d, 0, 'Z..']]);
/** Eyes shut: the lid line where the pupils were, skin over the irises. */
const blink = (g, d = 0) => poke(g, [[11 + d, 10, 'H'], [11 + d, 13, 'H'], [12 + d, 10, 's'], [12 + d, 13, 's']]);
const DOWN = sink(BASE, 23);

export const FRAMES = [BASE, sway(BASE), DOWN, sway(DOWN, 1), BASE, blink(DOWN, 1)];
export const MS = [450, 450, 450, 450, 450, 450];
export const NAME = 'A+B';
