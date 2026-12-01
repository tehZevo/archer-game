import { runtime } from './runtime';

export const cv = runtime.canvas as HTMLCanvasElement;
export const ctx = (() => {
  const c = runtime.ctx as CanvasRenderingContext2D;
  if (c) c.imageSmoothingEnabled = false;
  return c;
})();

/** Crisp pixels (the default) or a smooth bilinear upscale: the CSS scales the
 *  480×360 surface up to the window, imageSmoothingEnabled the sprites drawn
 *  onto it, and the setting softens the whole picture at once (see settings.ts). */
export function applySmoothing(smooth: boolean): void {
  ctx.imageSmoothingEnabled = smooth;
  cv.classList.toggle('smooth', smooth);
}
