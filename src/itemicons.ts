import { GLYPH, ICON, iconFrame } from './icons';
import { PAL } from './iconpal';
import type { GearKind } from './gear';
import type { Item, PotionStack } from './inventory';

/* ============================================================
   ITEM ICONS
   The one size every item icon wears (#910): a 10x10 glyph in a 12x12
   tile, the frame and palette the skill icons set (see icons.ts). One
   glyph per kind for now; the per-tier gear art is #791. Potions ship
   their own 12x12 art (see potionart.ts).
   ============================================================ */

/** The tile every item icon is drawn on: the skill icons' 10x10 glyph in its
 *  1px frame. */
export const ITEM_TILE = ICON;

/** The glyph each kind of item wears until its tier gets its own. */
export const ITEM_GLYPHS: Record<GearKind | 'trophy', string[]> = {
  // a single repeater, seen from above: bow limbs, bolt on the track, stock
  weapon: [
    'ww......ww',
    '.ww....ww.',
    '..ww..ww..',
    '...wxxw...',
    '....xx....',
    '....xx....',
    '....xx....',
    '....xx....',
    '....ww....',
    '...wwww...',
  ],
  // a light robe: shoulders, sleeves, a straight body
  armor: [
    '...pppp...',
    '..pppppp..',
    '.pppDDppp.',
    '.pp.DD.pp.',
    '..ppDDpp..',
    '..pppppp..',
    '..pppppp..',
    '..pppppp..',
    '...pppp...',
    '..........',
  ],
  // a trophy: a small cup on a footed base
  trophy: [
    '.gggggg...',
    '.gggggg...',
    '..gggg....',
    '...gg.....',
    '...gg.....',
    '..gggg....',
    '.gGGGGg...',
    '.gggggg...',
    '..........',
    '..........',
  ],
};

/** Which glyph an item wears: gear by its slot, a misc stack by its cup. */
const glyphFor = (item: Exclude<Item, PotionStack>): GearKind | 'trophy' =>
  item.what === 'gear' ? item.gear.kind : 'trophy';

const baked = new Map<GearKind | 'trophy', HTMLCanvasElement>();

/** The item's icon: its glyph on the shared 12x12 frame, drawn 1:1. */
export function itemTile(item: Exclude<Item, PotionStack>): HTMLCanvasElement {
  const key = glyphFor(item);
  let c = baked.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = ICON;
  const x = c.getContext('2d') as CanvasRenderingContext2D;
  iconFrame(x, 0, 0);
  paint(key, x);
  baked.set(key, c);
  return c;
}

/** Paints a glyph's pixels inside the frame the tile already wears. */
function paint(key: GearKind | 'trophy', x: CanvasRenderingContext2D): void {
  ITEM_GLYPHS[key].forEach((row, gy) => {
    for (let gx = 0; gx < GLYPH; gx++) {
      const col = PAL[row[gx]];
      if (col) x.fillRect(1 + gx, 1 + gy, 1, 1);
    }
  });
}
