import { fillRect, newGrid, type Grid } from './grid';

/* The HUD's baked chrome (art/hud/*), painted here and baked by `npm run bake`
   so its edges are hard pixels, never antialiased canvas strokes. */

/** The bottom bars' layout: three bars this wide, this far apart, this tall
 *  (not counting their 1px borders). */
export const BAR_W = 72, BAR_GAP = 4, BAR_H = 7;
/** The panel's light gray between the bars' borders and its own. */
const PAD = 2;
/** The panel behind the bottom bars: it spans the screen's width (bars
 *  centred) and sits on its bottom edge. Each bar has a 1px border outside
 *  it, PAD inside the panel's 1px border top and bottom (so the bar itself
 *  is BAR_BOTTOM above the screen's bottom). */
export const BAR_BOTTOM = 1 + PAD + 1;
export const PANEL = { w: 3 * BAR_W + 2 * BAR_GAP + 2 * 8, h: BAR_BOTTOM + BAR_H + BAR_BOTTOM };

/** The bottom panel: light gray inside a 1px solid black border, its
 *  corners rounded off (1px), shadowed 1px inside along the top and left. */
export function panelGrid(): Grid {
  const { w, h } = PANEL, g = newGrid(w, h);
  fillRect(g, 1, 0, w - 2, h, '#000000');     // border, less its corner pixels
  fillRect(g, 0, 1, w, h - 2, '#000000');
  fillRect(g, 1, 1, w - 2, h - 2, '#c3c8d1'); // fill
  // an inner shadow along the top and left: the fill under 50% black
  fillRect(g, 1, 1, w - 2, 1, '#626469');
  fillRect(g, 1, 2, 1, h - 3, '#626469');
  return g;
}
