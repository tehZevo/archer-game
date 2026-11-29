import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadGroup } from '../src/loading';

// The loading screen shows how far the boot has got (see src/loading.ts).
describe('the loading screen', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** Let the queued promise callbacks run. */
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

  it('counts the groups it waits on, and not the optional music', async () => {
    const progress = vi.fn(), done = vi.fn();
    vi.stubGlobal('window', { bootProgress: progress, bootDone: done });
    let settle!: () => void;

    loadGroup('tiles', [new Promise<void>((ok) => { settle = ok; })]);
    loadGroup('music', [new Promise<void>(() => undefined)], true); // decodes in the background

    expect(progress).toHaveBeenLastCalledWith('Loading tiles...', 0);
    settle();
    await flush();

    // the music is still decoding, but the screen only waits on the tiles
    expect(done).toHaveBeenCalled();
  });

  it('keeps the canvas for the loading screen until every group is in', async () => {
    vi.stubGlobal('window', {});
    vi.resetModules();
    const loading = await import('../src/loading');
    let settle!: () => void;

    loading.loadGroup('tiles', [new Promise<void>((ok) => { settle = ok; })]);
    expect(loading.isBooted()).toBe(false);

    settle();
    await flush();
    expect(loading.isBooted()).toBe(true);
  });
});
