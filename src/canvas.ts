import { runtime } from './runtime';
import { BASE_H, BASE_W, LOW_SCALE, smoothOn, type Smoothing } from './viewsize';

/** The canvas in the page (index.html). */
export const cv = runtime.canvas as HTMLCanvasElement;
/** Everything draws here: the page's canvas, or for LOW an offscreen 240×180
 *  surface that is upscaled onto it. A `let` because LOW swaps it. */
export let ctx = runtime.ctx as CanvasRenderingContext2D;

/** LOW's second canvas: the main canvas's frame, at double size. Made on first
 *  use, so the headless tests (no DOM) never touch it. */
let lowCanvas: HTMLCanvasElement | null = null;

/** Whether the drawing surface bilinear-filters what it draws. Only HIGH does:
 *  LOW's softness is CSS filtering the single 480×360 frame present() lands, so
 *  its surface blits 1:1 blocks. The one source of truth — render() sets it on
 *  the surface every frame, applySmoothing() sets it when the surface is made. */
export const surfaceSmooth = (level: Smoothing): boolean => level === 'high';

/** Crisp pixels (OFF, the default) or a smooth bilinear upscale — see
 *  settings.ts. OFF and HIGH draw straight to the page's 240×180 canvas, which
 *  CSS scales up to the window; LOW draws to an offscreen 240×180 surface that
 *  present() blits 2x onto the page's canvas, so the whole composed frame is
 *  filtered as one picture rather than sprite by sprite. */
export function applySmoothing(level: Smoothing): void {
  // The game always draws on the 240×180 grid: the page's canvas for OFF/HIGH,
  // the offscreen surface for LOW.
  const surface = level === 'low' ? (lowCanvas ??= document.createElement('canvas')) : cv;
  surface.width = BASE_W;
  surface.height = BASE_H;
  ctx = surface.getContext('2d') as CanvasRenderingContext2D;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // and for LOW the page's canvas is the second, double-sized one it lands on
  if (level === 'low') {
    cv.width = BASE_W * LOW_SCALE;
    cv.height = BASE_H * LOW_SCALE;
  }
  ctx.imageSmoothingEnabled = surfaceSmooth(level);
  cv.classList.toggle('smooth', smoothOn(level));
}

/** End of frame: LOW's 240×180 frame goes onto the visible canvas at 2x,
 *  pixel-perfect, and it is that 480×360 surface CSS bilinear-filters. A no-op
 *  for the levels that draw to the visible canvas directly. */
export function present(): void {
  if (ctx.canvas === cv) return;
  const screen = cv.getContext('2d') as CanvasRenderingContext2D;
  screen.imageSmoothingEnabled = false;
  screen.drawImage(ctx.canvas, 0, 0, cv.width, cv.height);
}
