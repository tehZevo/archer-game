import { clamp } from './util';
import type { Platform } from './types';

/** The surface height (y) of a platform at world x. A slope tile is one part
 *  of a slope `run` tiles long rising one tile: each part rises p.h / run
 *  across the tile, starting that much higher than the part before. */
export function surfaceYAt(p: Platform, x: number): number {
  if (!p.slope) return p.y;
  const t = clamp((x - p.x) / p.w, 0, 1); // 0 at the tile's left edge
  const rise = p.dir === -1 ? 1 - t : t;  // 0 = low end, 1 = high end
  const step = p.h / (p.run ?? 2);
  return p.y + p.h - ((p.part ?? 0) + rise) * step;
}
