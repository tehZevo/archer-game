import { fillRect, newGrid, type Grid } from './grid';

/* ============================================================
   PORTALS
   The warp pad: a tall oval of light standing on a glowing ring on the
   ground. Two looks are baked with the scenery (see artsheets.ts):
     portal/<frame>     blue, its inside wound into three spiral arms that
                        turn round a bright eye (town to town, and tinted
                        red for a way back down)
     portal-up/<frame>  light blue and white, its inside a stack of
                        chevrons rising through it (the ways up the tower)
   drawworld.ts plays the frames and tints them (a way down, a sealed portal).
   ============================================================ */

export const PORTAL_FRAMES = 8, PORTAL_FPS = 10;
export const PORTAL_W = 20, PORTAL_H = 30;

/** The oval's half-width and half-height, and its centre (above the ground ring). */
const RX = 9, RY = 12.5, CX = PORTAL_W / 2, CY = 13;

/** A portal's colours from the rim inward, its ground ring, and what fills
 *  the oval inside the rim at (dx, dy) from the centre (in radii, r the
 *  distance) on frame f. */
interface PadLook {
  rimDark: string; rim: string; ring: string; ringLit: string;
  inside: (dx: number, dy: number, r: number, f: number) => string;
}

/** Blue, with three spiral arms that wind further round the further in. */
const SPIRAL: PadLook = {
  rimDark: '#2a4f9a', rim: '#bfefff', ring: '#3a6ea5', ringLit: '#6fd3ff',
  inside: (dx, dy, r, f) => {
    if (r < 0.16) return '#ffffff'; // the eye
    const turn = (f / PORTAL_FRAMES) * (Math.PI * 2 / 3); // three arms: a third of a turn loops
    const arm = Math.cos(3 * (Math.atan2(dy, dx) - turn + r * 5));
    return arm > 0.45 ? '#9fe6ff' : arm > -0.25 ? '#4fb4f0' : '#2f6cc4';
  },
};

/** px between the rising chevrons: they climb a pixel a frame, so one gap loops. */
const CHEVRON_GAP = PORTAL_FRAMES;
/** Light blue and white: chevrons pointing up, climbing through the oval. */
const RISING: PadLook = {
  rimDark: '#2f6cb8', rim: '#ffffff', ring: '#4f94d8', ringLit: '#d8f4ff',
  inside: (dx, dy, r, f) => {
    // a chevron is a line y = c - k|x| (its point at the top); the frame moves it up
    const y = dy * RY - Math.abs(dx) * RX * 0.6 + f;
    const band = ((y % CHEVRON_GAP) + CHEVRON_GAP) % CHEVRON_GAP;
    if (band < 2) return '#ffffff';
    if (band < 4) return '#9fdcfa';
    return r < 0.45 ? '#7cc8f0' : '#4fa4e4';
  },
};

/** Frame f of a portal in its look. */
function padGrid(look: PadLook, f: number): Grid {
  const g = newGrid(PORTAL_W, PORTAL_H);
  // the ground ring: a flat oval of light under the portal
  for (let x = 0; x < PORTAL_W; x++) for (let y = PORTAL_H - 4; y < PORTAL_H; y++) {
    const d = Math.hypot((x + 0.5 - CX) / (RX + 0.5), (y + 0.5 - (PORTAL_H - 2)) / 2.2);
    if (d <= 1) fillRect(g, x, y, 1, 1, d > 0.7 ? look.ring : look.ringLit);
  }
  for (let y = 0; y < PORTAL_H - 3; y++) for (let x = 0; x < PORTAL_W; x++) {
    const dx = (x + 0.5 - CX) / RX, dy = (y + 0.5 - CY) / RY, r = Math.hypot(dx, dy);
    if (r > 1) continue;
    const col = r > 0.88 ? look.rimDark : r > 0.74 ? look.rim : look.inside(dx, dy, r, f);
    fillRect(g, x, y, 1, 1, col);
  }
  return g;
}

/** Frame f of the blue spiral portal (town to town; a way down tints it red). */
export const portalGrid = (f = 0): Grid => padGrid(SPIRAL, f);
/** Frame f of the rising portal (the ways up). */
export const upPortalGrid = (f = 0): Grid => padGrid(RISING, f);
