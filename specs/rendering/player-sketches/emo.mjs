// The seven emotes on the big head: neutral, flinch, smile, unamused, cry,
// angry, surprised, ugh. Each is cells poked over the neutral face.
import { poke } from './png.mjs';
import { BASE, PAL } from './big.mjs';
export { PAL };

// face rows: 8 forehead, 9 brows, 10-12 eyes (near 9-10, far 13-14), 13 cheek, 14-15 mouth, 16 chin
const SHUT = [[10, 9, 'ss'], [10, 13, 'ss'], [12, 9, 'ss'], [12, 13, 'ss']];
const face = (cells) => poke(BASE, cells);

// brows: outline-dark, free to angle into the forehead row (8) and the lash row (10)
const NOBROW = [[9, 8, 'sss'], [9, 13, 'ss']];
const flinch = face([
  [8, 10, 'H'], [9, 10, 's'], [8, 13, 'H'], [9, 13, 's'], // brows pinch up a pixel in the middle
  [10, 9, 'ss'], [11, 9, 'oo'], [12, 9, 'ss'], // near eye squeezed shut
  [10, 13, 'ss'], [11, 13, 'oo'], [12, 13, 'wE'], // far eye wincing half shut
  [14, 11, 'ooo'], // tight mouth
]);
const smile = face([
  [10, 8, 'sss'], [11, 8, 'sos'], [12, 8, 'oso'], // ^
  [10, 13, 'sss'], [11, 13, 'sos'], [12, 13, 'oso'], // ^
  [13, 7, 'u'], [13, 15, 'u'], // blush
  [14, 10, 'oooo'], [15, 10, 'oMMo'], [16, 11, 'oo'], // open grin
]);
const unamused = face([
  ...NOBROW, [10, 8, 'ooo'], [10, 13, 'ooo'], // brows flat, down on the lids
  [11, 9, 'oo'], [11, 13, 'oo'], [12, 9, 'EE'], [12, 13, 'EE'], // half-lidded
  [14, 11, 'SS'], [14, 12, 'oo'], // flat, off to one side
]);
const cry = face([
  ...SHUT, ...NOBROW, [9, 8, 'oo'], [8, 10, 'o'], [8, 13, 'o'], [9, 14, 'oo'], // tipped up in the middle
  [11, 9, 'oo'], [11, 13, 'oo'], [12, 9, 't'], [12, 14, 't'],
  [13, 9, 't'], [13, 14, 't'], [14, 9, 't'], // tears
  [14, 11, 'oo'], [15, 10, 'o'], [15, 13, 'o'], [14, 10, 's'], [14, 13, 's'], // frown
]);
const angry = face([
  ...NOBROW, [8, 8, 'o'], [9, 9, 'oo'], [10, 11, 'o'], [10, 12, 'o'], [9, 13, 'oo'], [8, 15, 'o'], // hard V
  [11, 9, 'we'], [11, 13, 'ew'], [12, 9, 'ww'], [12, 13, 'ww'], // glaring
  [14, 10, 'oooo'], [15, 10, 'oMMo'], [16, 10, 'oooo'], // shouting
]);
const surprised = face([
  ...NOBROW, [8, 8, 'ooo'], [8, 13, 'ooo'], // brows shot up
  [11, 9, 'we'], [11, 13, 'we'], [12, 9, 'ww'], [12, 13, 'ww'], // wide, tiny pupils
  [14, 11, 'oo'], [15, 11, 'oo'], // little o
  [9, 16, 't'], [10, 16, 't'], // sweat drop
]);
const ugh = face([
  ...SHUT, [11, 9, 'oo'], [11, 13, 'oo'], // -  -
  ...NOBROW, [9, 8, 'ooo'], [9, 13, 'oo'], // flat, heavy
  [14, 11, 'ss'], [15, 10, 'oooo'], // _
]);

export const FRAMES = [BASE, flinch, smile, unamused, cry, angry, surprised, ugh];
export const MS = FRAMES.map(() => 900);
export const NAME = 'Emotes: neutral, flinch, smile, unamused, cry, angry, surprised, ugh';
