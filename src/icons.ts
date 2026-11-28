import type { SkillKey } from './types';
import { PAL } from './iconpal';
import { ACTIVE_GLYPHS } from './iconactive';
import { PASSIVE_GLYPHS } from './iconpassive';

/* ============================================================
   SKILL ICONS
   One 10x10 icon per skill (upgrades and passives included),
   authored as 10x10 glyph grids and baked once at boot onto a shared
   frame: a white tile in a 1px black border with its corners cut out.
   '.' is transparent (shows the frame). Icons have this one size and
   are always drawn 1:1, never scaled.
   Glyphs: iconactive.ts / iconpassive.ts; colours: iconpal.ts.
   ============================================================ */

/** Every skill's glyph, by category (iconactive.ts, iconpassive.ts). */
const GLYPHS = { ...ACTIVE_GLYPHS, ...PASSIVE_GLYPHS } as Record<SkillKey, string[]>;

export const ICON_KEYS = Object.keys(GLYPHS) as SkillKey[];

/** The raw glyphs (for tests). */
export const ICON_GLYPHS = GLYPHS;

/** A glyph grid's size in px. */
export const GLYPH = 10;
/** The frame's border round the glyph, px. */
const BORDER = 1;
/** Icon size in px, the one and only (drawn 1:1 everywhere): the glyph in its frame. */
export const ICON = GLYPH + 2 * BORDER;

/** Fill the icon's shape at (x, y), `rows` rows down from its top: the
 *  square with its corner pixels cut out. */
function iconShape(x: CanvasRenderingContext2D, ox: number, oy: number, rows = ICON): void {
  for (let r = 0; r < Math.min(rows, ICON); r++) {
    const corner = r === 0 || r === ICON - 1 ? 1 : 0;
    x.fillRect(ox + corner, oy + r, ICON - 2 * corner, 1);
  }
}

/** Darken the top `frac` of an icon drawn at (x, y): a cooldown still running,
 *  in the icon's own shape. */
export function shadeIcon(x: CanvasRenderingContext2D, ox: number, oy: number, frac: number): void {
  if (frac <= 0) return;
  x.fillStyle = '#000a';
  iconShape(x, ox, oy, Math.ceil(ICON * frac));
}

function bake(glyph: string[]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ICON; c.height = ICON;
  const x = c.getContext('2d') as CanvasRenderingContext2D;
  // the shared frame: a black border with the corners cut, a white tile inside
  x.fillStyle = '#000'; iconShape(x, 0, 0);
  x.fillStyle = '#fff'; x.fillRect(BORDER, BORDER, GLYPH, GLYPH);
  glyph.forEach((row, gy) => {
    for (let gx = 0; gx < GLYPH; gx++) {
      const col = PAL[row[gx]];
      if (col) { x.fillStyle = col; x.fillRect(BORDER + gx, BORDER + gy, 1, 1); }
    }
  });
  return c;
}

let baked: Record<SkillKey, HTMLCanvasElement> | null = null;
/** A skill's icon (baked on first use). */
export function skillIcon(k: SkillKey): HTMLCanvasElement {
  baked ??= Object.fromEntries(ICON_KEYS.map((key) => [key, bake(GLYPHS[key])])) as Record<SkillKey, HTMLCanvasElement>;
  return baked[k];
}
