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
import { settingsKey, settingsUi } from './settings';
import { keysUi } from './keys';
import { closeLinkHelp, linkHelp, linkHelpKey, openLinkHelp } from './linkhelp';
import { openSkillEditor, skillEditor, skillEditorInput } from './skilleditor';
import { skillScreenKey } from './skillscreen';
import { openPause, pageSettingsKey, spendRow, statRows, throwRow, turnPage } from './pausemenu';
import type { PauseMenu } from './types';

/**
 * In-game windows that hold the world still while open: the shop, trainer, pet keeper, chair merchant,
 * stylist, quest board, settings and achievements (from the title menu), the
 * dev menu and the Esc menu (its pages: stats, skills, settings, awards).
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
  // the skill-links help screen (H): shows each skill and what it links into
  if (linkHelp.open) { linkHelpInput(); return true; }
  if (pressed('h')) { openLinkHelp(); return true; }
  // K opens the Esc menu on its skills page (and closes it again from there)
  if (pressed('k')) {
    if (game.pause?.page === 'skills') game.pause = null; else openPause('skills');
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
    || deathUi.open || settingsUi.open || achUi.open || linkHelp.open || dev.open || skillEditor.open || !!game.pause;
}

/** Z, Enter or Space: confirm in any window. */
const confirmed = (): boolean => pressed('z') || pressed('enter') || pressed(' ');

/** The stylist's window in town: the same keys as from the menu (X closes too). */
function stylistInput(): void {
  for (const k of ['up', 'down', 'left', 'right', 'escape'] as const) if (pressed(k)) stylistKey(k);
  if (confirmed()) stylistKey('enter');
  if (pressed('x')) stylistKey('escape');
}

/** The settings window's keys (X closes too, like the other windows). */
function settingsInput(): void {
  for (const k of ['up', 'down', 'left', 'right', 'escape'] as const) if (pressed(k)) settingsKey(k);
  if (confirmed()) settingsKey('enter');
  if (pressed('x')) settingsKey('escape');
}

/** The arrow keys, as the windows' key handlers name them. */
const NAV = ['up', 'down', 'left', 'right'] as const;

/** The achievements list: Up/Down scrolls, Esc / X / Z closes. */
function achInput(): void {
  for (const k of ['up', 'down', 'escape'] as const) if (pressed(k)) achKey(k);
  if (confirmed() || pressed('x')) achKey('escape');
}

/** The skill-links help screen: Up/Down scrolls, Esc / H / X closes. */
function linkHelpInput(): void {
  for (const k of ['up', 'down', 'escape'] as const) if (pressed(k)) linkHelpKey(k);
  if (pressed('h') || pressed('x')) closeLinkHelp();
}


/** Dev menu: Up/Down picks a stop, Z/Enter warps there, Esc or ` closes. */
export function devInput(dt: number): void {
  const n = devStops().length;
  if (repeated('up', dt)) dev.sel = (dev.sel + n - 1) % n;
  if (repeated('down', dt)) dev.sel = (dev.sel + 1) % n;
  if (pressed('escape')) dev.open = false;
  if (confirmed()) { dev.open = false; gotoPlace(devStops()[dev.sel].place); }
}

/** The Esc menu's pages. Q / E turn the page from anywhere; Left / Right do
 *  too, except where the page uses them itself (the skills page's tiers, the
 *  settings' values). X resumes, except on the stats page (where it throws a
 *  spare away). */
function pauseInput(m: PauseMenu, dt: number): void {
  if (pressed('q')) { turnPage(-1); return; }
  if (pressed('e')) { turnPage(1); return; }
  if (m.page === 'stats') { statsInput(m, dt); return; }
  if (pressed('x')) { game.pause = null; return; }
  if (m.page === 'skills') {
    for (const k of NAV) if (pressed(k)) skillScreenKey(k);
    if (confirmed()) skillScreenKey('enter');
  } else if (m.page === 'settings') pageSettingsInput();
  else {
    if (pressed('left')) { turnPage(-1); return; }
    if (pressed('right')) { turnPage(1); return; }
    for (const k of ['up', 'down'] as const) if (pressed(k)) achKey(k);
  }
}

/** The settings page: its keys as in the settings window, but DONE resumes. */
function pageSettingsInput(): void {
  for (const k of [...NAV, 'escape'] as const) if (pressed(k)) pageSettingsKey(k);
  if (confirmed()) pageSettingsKey('enter');
}

/** The stats page: Up/Down (held, repeating) moves, Left/Right pages, Z spends, X throws a spare away. */
function statsInput(m: PauseMenu, dt: number): void {
  const n = statRows().length;
  if (repeated('up', dt)) m.row = (m.row + n - 1) % n;
  if (repeated('down', dt)) m.row = (m.row + 1) % n;
  if (pressed('left')) { turnPage(-1); return; }
  if (pressed('right')) { turnPage(1); return; }
  if (confirmed()) spendRow(m);
  if (pressed('x')) throwRow(m);
}
