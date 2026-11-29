/* ============================================================
   LOADING
   What the boot still waits on, for the loading screen (index.html):
   each asset group (sprites, tiles, music...) registers the loads it
   started, and as they settle the screen hears how far along the boot
   is, labelled with the first group not done yet. The loading screen
   (boot.ts) shows the bundle's own download first; this picks up from there.
   ============================================================ */

declare global {
  interface Window {
    /** The loading screen's progress: a label ("Loading music...") and 0..1. */
    bootProgress?: (label: string, frac: number) => void;
    /** Everything's loaded: the loading screen goes. */
    bootDone?: () => void;
  }
}

interface Group { label: string; total: number; done: number; optional?: boolean }
const groups: Group[] = [];

/** Tell the loading screen where the boot is. The optional groups (music)
 *  load alongside the rest and are left out of the bar's arithmetic. */
function report(): void {
  if (typeof window === 'undefined') return;
  const needed = groups.filter((g) => !g.optional);
  const total = needed.reduce((n, g) => n + g.total, 0);
  const done = needed.reduce((n, g) => n + g.done, 0);
  const next = needed.find((g) => g.done < g.total);
  if (next) window.bootProgress?.(`Loading ${next.label}...`, total ? done / total : 1);
  else {
    booted = true;
    window.bootDone?.();
  }
}

/** Whether the boot is done, so the game has the canvas (until then the
 *  loading screen draws on it, see boot.ts). */
let booted = false;
export const isBooted = (): boolean => booted;

/** A group of loads the boot waits on, shown as "Loading <label>...".
 *  Each counts once it settles (a failed load doesn't hold the boot up).
 *  An `optional` group (the music) loads alongside the rest without
 *  gating the loading screen, so the menu appears before it decodes. */
export function loadGroup(label: string, loads: Promise<unknown>[], optional = false): void {
  const g: Group = { label, total: loads.length, done: 0, optional };
  groups.push(g);
  for (const l of loads) void l.catch(() => undefined).then(() => { g.done++; report(); });
  report();
}

/** An image, once it has loaded. */
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = fail;
    img.src = src;
  });
}

/** Nothing (more) to wait on: let the loading screen go once the groups are done. */
export function bootReady(): void {
  report();
}
