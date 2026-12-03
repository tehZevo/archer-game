import { GLYPH, ICON, iconFrame } from './icons';
import { PAL } from './iconpal';
import { art } from './artsheets';
import type { GearKind } from './gear';
import type { Item } from './inventory';

/* ============================================================
   ITEM ICONS
   The one size every item icon wears (#910): a 10x10 glyph in a 12x12
   tile, the frame and palette the skill icons set (see icons.ts). One
   glyph per gear slot for now; the per-tier art is #791. Potions and
   the misc bag ship as their own baked 12x12 art.
   ============================================================ */

/** The glyph each gear slot wears until its tier gets its own. */
export const ITEM_GLYPHS: Record<GearKind, string[]> = {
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
};

/** The tile every item icon is drawn on: the skill icons' 10x10 in its 1px frame. */
export const ITEM_TILE = ICON;

const baked = new Map<GearKind, HTMLCanvasElement>();

/** A gear slot's glyph, baked onto the shared 12x12 frame (cached). */
function gearTile(kind: GearKind): HTMLCanvasElement {
  let c = baked.get(kind);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = ICON;
  const x = c.getContext('2d') as CanvasRenderingContext2D;
  iconFrame(x, 0, 0);
  ITEM_GLYPHS[kind].forEach((row, gy) => {
    for (let gx = 0; gx < GLYPH; gx++) {
      const col = PAL[row[gy]];
      if (col) x.fillRect(1 + gx, 1 + gy, 1, 1);
    }
  });
  baked.set(kind, c);
  return c;
}

/** The icon an item wears, all of them 12x12: a potion's own tier art, the
 *  generic misc bag (#972), or the gear slot's glyph. */
export function itemTile(item: Item): CanvasImageSource {
  if (item.what === 'potion') return art(`potion/${item.potion}/${item.tier}`);
  if (item.what === 'trophy') return art('misc/bag');
  return gearTile(item.gear.kind);
}
