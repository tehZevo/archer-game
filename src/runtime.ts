// The single DOM boundary. Everything that touches the browser goes through
// here, so the game logic can run headless (node) with stub implementations.

export interface Runtime {
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
}

const isBrowser = typeof document !== 'undefined';

function create(): Runtime {
  if (isBrowser) {
    const canvas = document.getElementById('c') as HTMLCanvasElement;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    return { canvas, ctx };
  }

  // Headless defaults: a canvas-less runtime so logic-only tests can import
  // the whole module graph without a DOM.
  return { canvas: null, ctx: null };
}

export const runtime: Runtime = create();
