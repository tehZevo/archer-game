import { fillRect, newGrid, type Grid } from './grid';

/* ============================================================
   MISC ART
   The one icon every mob's loot wears (#972): a brown drawstring bag,
   its neck cinched with a red string tied off to the side. A 10x10
   glyph on the 12x12 tile every item icon shares (#910) - the same
   black frame the skill icons wear.
   Baked to PNG with the rest of the scenery (artsheets.ts: misc/bag).
     o outline   b cloth   B cloth shade   h cloth highlight
     r string    R string shade
   ============================================================ */

/** The tile the icon sits in, frame included. */
export const MISC_TILE = 12;

const BAG = [
  '........Rr',
  '.......rRr',
  '...oooRr..',
  '...ohhr...',
  '..orrrro..',
  '.ohbbbbBo.',
  '.ohbbbbBo.',
  '.obbbbbBo.',
  '.obbbbbBo.',
  '..oBBBBo..',
];

const PAL: Record<string, string> = {
  o: '#0d1424',
  b: '#8a5f3a',
  B: '#6a4426',
  h: '#a87c50',
  r: '#e0552f',
  R: '#a83a1e',
};

/** The misc bag's icon as pixels: the shared frame and the bag on top, or the
 *  bare 10x10 pouch when `bare` (loot on the floor, #1065). */
export function miscGrid(bare = false): Grid {
  const size = bare ? BAG[0].length : MISC_TILE;
  const g = newGrid(size, size);
  if (!bare) {
    // the frame: a 1px border with its corners cut, a white tile inside
    for (let r = 0; r < MISC_TILE; r++) {
      const corner = r === 0 || r === MISC_TILE - 1 ? 1 : 0;
      fillRect(g, corner, r, MISC_TILE - 2 * corner, 1, '#000');
    }
    fillRect(g, 1, 1, MISC_TILE - 2, MISC_TILE - 2, '#fff');
  }
  const pad = bare ? 0 : (MISC_TILE - BAG[0].length) / 2;
  BAG.forEach((row, y) => [...row].forEach((ch, x) => { if (PAL[ch]) fillRect(g, x + pad, y + pad, 1, 1, PAL[ch]); }));
  return g;
}
