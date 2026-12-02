import { beforeEach, describe, expect, it, vi } from 'vitest';
import { memoryStorage, release, tap } from './helpers';
import { game, gotoPlace, player } from '../src/state';
import { wallet } from '../src/economy';
import { nextPlace, placeKey, placeWithFloor } from '../src/world';
import { clearSave, load, save } from '../src/save';
import { WARP_FEE, closeWarp, warpRows, warpScroll, warpUi } from '../src/warp';
import { confirmUi } from '../src/confirm';
import type { Portal } from '../src/types';

const DRIFTWOOD = { town: 'driftwood' };
const here = (): string => placeKey(game.floor.place);

/** Stand on a portal, ready for the `Up` press. */
function standOn(p: Portal): void {
  player.x = p.x;
  player.y = p.y - player.h;
  player.vx = 0;
  player.vy = 0;
  player.onGround = true;
  player.climb = null;
}

/** Stand on the town's way up. */
function atTheSummit(): void { standOn(game.floor.portals.find((q) => !q.down)!); }

describe('the summit portal warp', () => {
  beforeEach(() => {
    release();
    closeWarp();
    gotoPlace(DRIFTWOOD);
    game.visited = ['driftwood', 'mossgate', 'saltwick'];
  });

  it('reaching a town puts it on the list for the rest of the run', () => {
    expect(game.visited).toContain('driftwood');
    gotoPlace({ town: 'mossgate' });
    expect(game.visited).toContain('mossgate');
    expect(game.visited.length).toBe(3); // a repeat visit doesn't list it twice
  });

  it('the way up is free, and each town you have reached costs the fee', () => {
    const up = game.floor.portals.find((q) => !q.down)!;
    atTheSummit();
    tap('up');
    expect(warpUi.open).toBe(true);
    const rows = warpRows();
    expect(rows[0].to).toEqual(up.to);
    expect(rows[0].price).toBe(0);
    expect(rows[0].label).toBe(up.label);
    // the town you're standing in isn't on offer
    expect(rows.map((r) => r.label)).toEqual([up.label, 'Mossgate Village', 'Saltwick Port']);
    expect(rows[1].price).toBe(WARP_FEE);
    expect(nextPlace(DRIFTWOOD)).toEqual(up.to);
  });

  it('Z on a town pays the fee and warps you there', () => {
    atTheSummit();
    tap('up');
    wallet.coins = 800;
    tap('down'); // Mossgate Village
    tap('z');
    expect(here()).toBe('mossgate');
    expect(wallet.coins).toBe(800 - WARP_FEE);
    expect(warpUi.open).toBe(false);
  });

  it('the way up costs nothing', () => {
    atTheSummit();
    tap('up');
    wallet.coins = 100;
    tap('z');
    expect(here()).toBe('woods-1');
    expect(wallet.coins).toBe(100);
  });

  it('a town you can\'t afford says so and stays on the list', () => {
    atTheSummit();
    tap('up');
    wallet.coins = WARP_FEE - 1;
    tap('down');
    tap('z');
    expect(warpUi.open).toBe(true);
    expect(warpUi.note).toBe(`NEED ${WARP_FEE}G`);
    expect(here()).toBe('driftwood');
    expect(wallet.coins).toBe(WARP_FEE - 1);
  });

  it('the list scrolls to keep the picked town in view', () => {
    game.visited = ['saltwick', 'driftwood', 'mossgate', 'fernwick', 'sporehollow', 'glimmerdeep', 'gearholm', 'reedmouth', 'tidewatch'];
    atTheSummit();
    tap('up');
    expect(warpRows().length).toBe(9); // the way up plus eight towns
    for (let i = 0; i < 8; i++) tap('down');
    expect(warpUi.sel).toBe(8);
    expect(warpRows()[warpUi.sel].label).toBe('Tidewatch Outpost');
    // the window shows eight rows, so the picked one sits at the bottom of them
    expect(warpRows().length - warpScroll()).toBeLessThanOrEqual(8);
  });

  it('the visited towns are saved with the run', () => {
    vi.stubGlobal('localStorage', memoryStorage());
    wallet.coins = 1234;
    save();
    game.visited = [];
    wallet.coins = 0;
    load();
    expect(game.visited).toEqual(['driftwood', 'mossgate', 'saltwick']);
    expect(wallet.coins).toBe(1234);
    clearSave();
    vi.unstubAllGlobals();
  });
});

describe('a path floor\'s portals', () => {
  beforeEach(() => {
    release();
    closeWarp();
    gotoPlace({ path: 'woods', floor: 3 });
  });

  it('the way up warps on Up, with no destination list', () => {
    standOn(game.floor.portals.find((q) => !q.down)!);
    tap('up');
    expect(warpUi.open).toBe(false);
    expect(confirmUi.open).toBe(false);
    expect(here()).toBe('woods-4');
  });

  it('the way back asks first, then goes to the town below', () => {
    const back = game.floor.portals.find((q) => q.down)!;
    standOn(back);
    tap('up');
    expect(warpUi.open).toBe(false);
    expect(confirmUi.open).toBe(true);
    expect(confirmUi.title).toBe(`Return to ${back.label}?`);
    tap('z');
    expect(here()).toBe('driftwood');
  });
});
