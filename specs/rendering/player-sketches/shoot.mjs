// His shot (draw, release, follow-through) and spin, holding two crossbows
// (not drawn yet: the hands are empty, their points kept for the crossbows).
// The draw raises both arms toward the target, the release kicks them up
// and back a pixel in the recoil, and the follow-through lowers them, the
// scarf tail settling. The spin tucks the knees up, the arms held out.
import { body, HEAD, PAL, sway } from './big.mjs';
export { PAL };

function stack(layers) {
  const out = Array.from({ length: 28 }, () => Array(20).fill('.'));
  for (const [lx, ly, rows] of layers) rows.forEach((r, y) => [...r].forEach((ch, x) => {
    if (ch !== '.' && x + lx >= 0 && x + lx < 20 && y + ly >= 0 && y + ly < 28) out[ly + y][lx + x] = ch;
  }));
  return out.map((r) => r.join(''));
}

/** An arm held out toward the target (our right), `len` px from the elbow
 *  (or, tucked behind the body, the shoulder) to the knuckles: the bare
 *  forearm, a 3px bracer at the wrist, and a round fist, its fingers curled
 *  under. `elbow` rounds the arm's back end (the front arm's, over the body). */
export function reach(len, elbow = false) {
  const a = len - 6 - (elbow ? 1 : 0); // bare forearm
  const end = elbow ? ['.', 'D', 'D', '.', '.'] : ['', '', '', '', ''];
  return [
    end[0] + 'D'.repeat(a) + 'YYY' + 'DD.',
    end[1] + 's'.repeat(a) + 'ppp' + 'ssD',
    end[2] + 'S'.repeat(a) + 'PPP' + 'SsD',
    end[3] + 'D'.repeat(a) + 'YYY' + 'SSD',
    end[4] + '.'.repeat(a + 3) + 'DD.',
  ];
}

/** A frame's layers: the body (turned toward the target) from the scarf
 *  down, and each arm as [x, y, rows]: the back one behind the body, the
 *  front one across the chest. `hands` are the fists, for the crossbows. */
export function layers({ back, front, turn = 1, flare = false, legs }) {
  let b = body(turn);
  if (flare) b = sway(b);
  if (legs) b = [...b.slice(0, 23), ...legs];
  return {
    body: [0, 15, b.slice(15)],
    back: [back[0], back[1], reach(back[2])],
    front: [front[0], front[1], reach(front[2], true)],
    hands: [fist(back), fist(front)],
  };
}
/** Where an arm [x, y, len]'s fist is, in frame pixels. */
export const fist = ([x, y, len]) => [x + len - 2, y + 2];

const draw = (o) => { const l = layers(o); return stack([l.back, l.body, [0, 0, HEAD], l.front]); };

// [x, y, len] of each arm
export const SHOT = [
  { back: [13, 18, 6], front: [4, 20, 9] }, // draw: raising them
  { back: [12, 15, 7], front: [3, 17, 10], flare: true }, // release: kicked up and back
  { back: [13, 16, 7], front: [4, 18, 10], flare: true }, // follow-through
];

// The spin (Cyclone Sweep, either side of its whirl): the knees pulled up
// ahead, the boots tucked under them, the arms held out as on the follow-through.
const TUCK = [
  '.....YppppppppY.....',
  '.....YpPPPPPPpY.....',
  '......YYYYYYFffF....',
  '...........FffffF...',
  '...........FFFFF....',
];
export const SPIN = [{ ...SHOT[2], legs: TUCK }];

export const FRAMES = [...SHOT, ...SPIN].map(draw);
export const MS = [100, 120, 300, 600];
export const NAME = 'Shoot, spin (male)';
