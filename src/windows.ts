import { game, gotoPlace } from './state';
import { pressed, repeated } from './input';
import { achKey, achUi } from './achievements';
import { shop, shopInput, trainer, trainerInput } from './economy';
import { petShop, petShopInput } from './pets';
import { chairShop, chairShopInput } from './chairs';
import { dev, devStops } from './dev';
import { stylist, stylistKey } from './stylist';
import { board, boardInput } from './quests';
import { confirmInput, confirmUi } from './confirm';
import { deathInput, deathUi } from './deathui';
import { arrowsFree, settingsKey, settingsUi } from './settings';
import { keysUi } from './keys';
import { helpKey } from './linkhelp';
import { openSkillEditor, skillEditor, skillEditorInput } from './skilleditor';
import { atTabEdge, skillScreenKey } from './skillscreen';
import { openPause, moveSlot, pageSettingsKey, spendRow, statRows, throwRow, turnPage, wearSlot } from './pausemenu';
import type { PauseMenu } from './types';

/**
 * In-game windows that hold the world still while open: the shop, trainer, pet keeper, chair merchant,
 * stylist, quest board, settings and achievements (from the title menu), the
 * dev menu and the Esc menu (its pages: stats, skills, settings, awards, help).
 * Returns true when one took this frame's input (the world doesn't step).
 */
export function windowInput(dt: number): boolean {
  if (shop.open) { shopInput(); return true; }
  if (trainer.open) { trainerInput(); return true; }
  if (petShop.open) { petShopInput(); return true; }
  if (chairShop.open) { chairShopInput(); return true; }
  if (stylist.open) { stylistInput(); return true; }
  if (board.open) { boardInput(); return true; }
  if (confirmUi.open) { confirmInput(); return true; }
  if (deathUi.open) { deathInput(); return true; }
  // the settings window (from the title menu)
  if (settingsUi.open) { settingsInput(); return true; }
  if (achUi.open) { achInput(); return true; }
  // K / H open the Esc menu on its skills / help page (and close it again from there)
  for (const [key, page] of [['k', 'skills'], ['h', 'help']] as const) {
    if (!pressed(key)) continue;
    if (game.pause?.page === page) game.pause = null; else openPause(page);
    return true;
  }
  // dev menu (?dev only): ` opens it; it freezes the game like the pause menu
  if (dev.on && pressed('`')) dev.open = !dev.open;
  if (dev.open) { devInput(dt); return true; }
  // the skill timing & link editor (?dev only): T opens it over the frozen game
  if (dev.on && pressed('t')) { openSkillEditor(); return true; }
  if (skillEditor.open) { skillEditorInput(dt); return true; }
  // the Esc menu: Esc opens it on the stats page and resumes from any page
  // (the key editor on the settings page takes its own Esc)
  if (game.pause?.page === 'settings' && keysUi.open) { pageSettingsInput(); return true; }
  if (pressed('escape')) { if (game.pause) game.pause = null; else openPause(); return true; }
  if (game.pause) { pauseInput(game.pause, dt); return true; }
  return false;
}

/** True while any of those windows is open (so Enter belongs to it, not the chat line). */
export function windowOpen(): boolean {
  return shop.open || trainer.open || petShop.open || chairShop.open || stylist.open || board.open || confirmUi.open
    || deathUi.open || settingsUi.open || achUi.open || dev.open || skillEditor.open || !!game.pause;
}

/** Z, Enter or Space: confirm in any window. */
const confirmed = (): boolean => pressed('double-shot') || pressed('enter') || pressed(' ');

/** The stylist's window in town: the same keys as from the menu (X closes too). */
function stylistInput(): void {
  for (const k of ['up', 'down', 'left', 'right', 'escape'] as const) if (pressed(k)) stylistKey(k);
  if (confirmed()) stylistKey('enter');
  if (pressed('pick-up')) stylistKey('escape');
}

/** The settings window's keys (X closes too, like the other windows). */
function settingsInput(): void {
  for (const k of ['up', 'down', 'left', 'right', 'escape'] as const) if (pressed(k)) settingsKey(k);
  if (confirmed()) settingsKey('enter');
  if (pressed('pick-up')) settingsKey('escape');
}

/** The arrow keys, as the windows' key handlers name them. */
const NAV = ['up', 'down', 'left', 'right'] as const;

/** The achievements list: Up/Down scrolls, Esc / X / Z closes. */
function achInput(): void {
  for (const k of ['up', 'down', 'escape'] as const) if (pressed(k)) achKey(k);
  if (confirmed() || pressed('pick-up')) achKey('escape');
}

/** Dev menu: Up/Down picks a stop, Z/Enter warps there, Esc or ` closes. */
export function devInput(dt: number): void {
  const n = devStops().length;
  if (repeated('up', dt)) dev.sel = (dev.sel + n - 1) % n;
  if (repeated('down', dt)) dev.sel = (dev.sel + 1) % n;
  if (pressed('escape')) dev.open = false;
  if (confirmed()) { dev.open = false; gotoPlace(devStops()[dev.sel].place); }
}

/** Can Left / Right turn the Esc menu's page? Not where the page uses them
 *  itself: the skills page's tiers (until the first / last one), the
 *  settings' values (rows without one let them through). */
function arrowsTurn(m: PauseMenu, k: 'left' | 'right'): boolean {
  if (m.page === 'skills') return atTabEdge(k);
  if (m.page === 'settings') return arrowsFree();
  return true;
}

/** The Esc menu's pages. Q / E turn the page from anywhere; Left / Right do
 *  too (see arrowsTurn). X resumes, except on the stats page (where it throws
 *  a spare away). */
function pauseInput(m: PauseMenu, dt: number): void {
  if (pressed('rush-toss')) { turnPage(-1); return; }
  if (pressed('crystal-tide')) { turnPage(1); return; }
  for (const [k, d] of [['left', -1], ['right', 1]] as const) if (pressed(k) && arrowsTurn(m, k)) { turnPage(d); return; }
  if (m.page === 'stats') { statsInput(m, dt); return; }
  if (m.page === 'inventory') { bagInput(m, dt); return; }
  if (pressed('pick-up')) { game.pause = null; return; }
  if (m.page === 'skills') {
    for (const k of NAV) if (pressed(k)) skillScreenKey(k);
    if (confirmed()) skillScreenKey('enter');
  } else if (m.page === 'settings') pageSettingsInput();
  else {
    for (const k of ['up', 'down'] as const) if (pressed(k)) (m.page === 'help' ? helpKey : achKey)(k);
    if (m.page === 'help' && confirmed()) helpKey('enter');
  }
}

/** The settings page: its keys as in the settings window, but DONE resumes. */
function pageSettingsInput(): void {
  for (const k of [...NAV, 'escape'] as const) if (pressed(k)) pageSettingsKey(k);
  if (confirmed()) pageSettingsKey('enter');
}

/** The stats page: Up/Down (held, repeating) moves, Z spends, X throws a spare away. */
function statsInput(m: PauseMenu, dt: number): void {
  const n = statRows().length;
  if (repeated('up', dt)) m.row = (m.row + n - 1) % n;
  if (repeated('down', dt)) m.row = (m.row + 1) % n;
  if (confirmed()) spendRow(m);
  if (pressed('x')) throwRow(m);
}

/** The bag page: Up/Down moves the cursor over the worn pair and the grid,
 *  Z wears the selected piece (or takes the worn one off), X throws it away.
 *  Left/Right page, as on every other page. */
function bagInput(m: PauseMenu, dt: number): void {
  if (repeated('up', dt)) moveSlot(m, -1);
  if (repeated('down', dt)) moveSlot(m, 1);
  if (confirmed()) wearSlot(m);
  if (pressed('x')) throwRow(m);
}
