/** The canvas's logical (backing-store) size: everything draws at integer
 *  pixels on this grid, and CSS upscales it to fit the screen with
 *  image-rendering:pixelated. Shared by the game (render.ts) and the boot
 *  screen (boot.ts). */
export const BASE_W = 240;
export const BASE_H = 180;
