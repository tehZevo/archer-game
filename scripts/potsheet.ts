import { writeFileSync } from 'node:fs';
import { newGrid } from '../src/grid';
import { POTION_TIERS, POTION_TILE, potionGrid, type PotionLiquid } from '../src/potionart';
import { encodePng } from './png';

/* Renders the potion icons side by side, scaled up, to .tmp/pot/sheet.png.
   Usage: npm run pot [hp|mp]  (both rows if no kind is given) */

const SCALE = 12, GAP = 2;
const kinds = (process.argv[2] ? [process.argv[2]] : ['hp', 'mp']) as PotionLiquid[];
const cell = POTION_TILE + GAP;
const out = newGrid((POTION_TIERS.length * cell + GAP) * SCALE, (kinds.length * cell + GAP) * SCALE);
for (let i = 0; i < out.px.length; i += 4) out.px.set([0x0d, 0x15, 0x26, 255], i); // an inventory cell's backing
kinds.forEach((kind, row) => POTION_TIERS.forEach((tier, col) => {
  const g = potionGrid(kind, tier);
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const i = (y * g.w + x) * 4;
    if (!g.px[i + 3]) continue;
    for (let yy = 0; yy < SCALE; yy++) for (let xx = 0; xx < SCALE; xx++) {
      const ox = ((GAP + col * cell + x) * SCALE + xx), oy = ((GAP + row * cell + y) * SCALE + yy);
      out.px.set(g.px.subarray(i, i + 4), (oy * out.w + ox) * 4);
    }
  }
}));
writeFileSync('.tmp/pot/sheet.png', encodePng(out));
console.log('wrote .tmp/pot/sheet.png');
