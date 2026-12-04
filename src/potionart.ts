import { fillRect, newGrid, type Grid } from './grid';

/* ============================================================
   POTION ART
   The inventory icons for the five potion tiers (#726, #992). Each is a 10x10
   glyph centred in a 12x12 tile. The shape grows with the tier; HP and
   MP share every silhouette and differ only in the liquid's colour.
   Baked to PNG with the rest of the scenery (artsheets.ts: potion/<kind>/<tier>).
     o outline   c cork   C cork shade   g empty glass   s shine
     l liquid    L liquid shade
   ============================================================ */

export const POTION_TIERS = ['tiny', 'small', 'medium', 'large', 'huge'] as const;
export type PotionTier = typeof POTION_TIERS[number];
export type PotionLiquid = 'hp' | 'mp';

/** The tile an icon sits in, and the glyph inside it. */
export const POTION_TILE = 12;

/* Tiny: a little round vial. */
const VIAL = [
  '..........',
  '..........',
  '..........',
  '....oo....',
  '...occo...',
  '...oslo...',
  '..osllLo..',
  '..ollLLo..',
  '...oLLo...',
  '....oo....',
];

/* Small: a narrow test tube with a rounded base. */
const TUBE = [
  '...oooo...',
  '...occo...',
  '...oCCo...',
  '...oggo...',
  '...osgo...',
  '...oslo...',
  '...olLo...',
  '...olLo...',
  '...olLo...',
  '....oo....',
];

/* Medium: a teardrop, a cork and glass neck over a round-bottomed body. */
const TEARDROP = [
  '....oo....',
  '...occo...',
  '...oCCo...',
  '...oggo...',
  '...osLo...',
  '..osllLo..',
  '.osllllLo.',
  '.ollllLLo.',
  '..oLLLLo..',
  '...oooo...',
];

/* Large: a big round flask under a wide cork, filling the tile. */
const FLASK = [
  '..oooooo..',
  '..occcco..',
  '..oCCCCo..',
  '.oogggsoo.',
  'osslllllLo',
  'osllllllLo',
  'ollllllLLo',
  'ollllllLLo',
  '.oLLLLLLo.',
  '..oooooo..',
];

/* Huge: a tall jug, a narrow cork over square shoulders and a body full to
   the neck, so it reads bigger than the flask. */
const JUG = [
  '...oooo...',
  '...occo...',
  '..ooCCoo..',
  '.osllllLo.',
  'osllllllLo',
  'osllllllLo',
  'ollllllLLo',
  'ollllllLLo',
  'ollllllLLo',
  '.oooooooo.',
];

const SHAPES: Record<PotionTier, string[]> = { tiny: VIAL, small: TUBE, medium: TEARDROP, large: FLASK, huge: JUG };

const BASE: Record<string, string> = { o: '#0d1424', c: '#c8946a', C: '#8a5e3a', g: '#b8c6dc', s: '#f2e8f8' };
const LIQUID: Record<PotionLiquid, Record<string, string>> = {
  hp: { l: '#d83a4a', L: '#8a1e2a' },
  mp: { l: '#3f74d8', L: '#22418a' },
};

/** A potion's icon as pixels: its tier's shape, filled with its kind's liquid,
 *  centred in the 12x12 tile - or the bare 10x10 vial when `bare` (loot on the
 *  floor, #1065). */
export function potionGrid(kind: PotionLiquid, tier: PotionTier, bare = false): Grid {
  const rows = SHAPES[tier], pal = { ...BASE, ...LIQUID[kind] }, size = rows[0].length;
  const g = newGrid(bare ? size : POTION_TILE, bare ? size : POTION_TILE);
  const pad = bare ? 0 : (POTION_TILE - size) / 2;
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) fillRect(g, x + pad, y + pad, 1, 1, pal[ch]); }));
  return g;
}
