import { game, gotoPlace } from './state';
import { confirmed, pressed } from './input';
import { wallet } from './economy';
import { sfx } from './audio';
import type { Portal } from './types';
import { isTown, lastTown, placeWithFloor, townById, type Place } from './world';
import { bump } from './achievements';

/* ============================================================
   WARP
   The portal on a town's summit takes you up the usual way, and also
   warps to any town you have already reached for a fee. Up/Down picks
   a destination, Z (Enter, Space) goes, Esc (X) cancels. The list
   scrolls to keep the picked row in view. State and input only;
   drawn in warpdraw.ts.

   The towns on offer are the ones reached this run, held in game.visited
   (see state.ts) and saved with the rest of the run.
   ============================================================ */

/** What a warp to a town you've reached costs. */
export const WARP_FEE = 500;

/** Rows shown at once (the list scrolls to keep the picked row in view). */
export const WARP_ROWS = 8;

export const warpUi = {
  open: false,
  sel: 0,
  note: '',
  /** The portal you're standing at: its way up heads the list. */
  to: null as Place | null,
  label: '',
};

/** One row of the list: where it goes, what it costs, and what it's called. */
export interface WarpRow { to: Place; price: number; label: string }

/** The summit portal's list: the way it leads (free), then every town you've
 *  reached that isn't the one you're standing in (for the fee). */
export function warpRows(): WarpRow[] {
  const rows: WarpRow[] = [{ to: warpUi.to!, price: 0, label: warpUi.label }];
  const home = lastTown(game.floor.place);
  for (const id of game.visited) {
    if (id === home) continue;
    rows.push({ to: { town: id }, price: WARP_FEE, label: townById(id).name });
  }
  return rows;
}

/** The row at the top of the window, kept under the picked one. */
export const warpScroll = (): number => {
  const n = Math.min(WARP_ROWS, warpRows().length);
  return Math.max(0, Math.min(warpUi.sel - (n >> 1), Math.max(0, warpRows().length - n)));
};

export function openWarp(p: Portal): void {
  warpUi.open = true; warpUi.sel = 0; warpUi.note = '';
  warpUi.to = p.to; warpUi.label = p.label ?? placeWithFloor(p.to);
}
export function closeWarp(): void { warpUi.open = false; warpUi.note = ''; }

/** Pay and travel. A town you can't afford stays on the list. */
function choose(row: WarpRow): void {
  if (row.price > wallet.coins) { warpUi.note = `NEED ${row.price}G`; return; }
  wallet.coins -= row.price;
  closeWarp();
  if (!isTown(row.to) && !game.floor.town) bump('floors'); // climbed past a combat floor
  sfx.portal();
  gotoPlace(row.to);
}

/** The window's keys: Up/Down pick, Z goes, Esc (or X) cancels. */
export function warpInput(): void {
  const n = warpRows().length;
  if (pressed('up')) { warpUi.sel = (warpUi.sel + n - 1) % n; warpUi.note = ''; }
  else if (pressed('down')) { warpUi.sel = (warpUi.sel + 1) % n; warpUi.note = ''; }
  else if (pressed('escape') || pressed('pick-up')) closeWarp();
  else if (confirmed()) choose(warpRows()[warpUi.sel]);
}
