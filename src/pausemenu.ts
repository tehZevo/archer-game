import { critChance, critMult, critOverflow } from './combat';
import { ctx } from './canvas';
import { game, player } from './state';
import { dev, resetStats } from './dev';
import { spendStat, STAT_INFO, STAT_KEYS, statTotal } from './progress';
import { armorSoak, gear, unequip, wear, weaponWatt } from './gear';
import type { GearItem } from './gear';
import { SLOTS, inventory } from './inventory';
import { settingsKey, settingsTap, settingsUi, SETTING_ROWS } from './settings';
import { drawSettings } from './settingsdraw';
import { achUi } from './achievements';
import { drawAchievements } from './achdraw';
import { closeKeys, keysUi } from './keys';
import { drawSkillScreen, resetSkillScreen } from './skillscreen';
import { drawHelp, resetHelp } from './linkhelp';
import { text, textWidth } from './font';
import { fmtNum } from './util';
import type { PauseMenu, PausePage } from './types';

/* ---------------- the Esc menu ----------------
   A row of full screens you page through left/right: STATS (spend AP, what
   you wear), INVENTORY (the 30-slot grid), SKILLS (the skill screen, also K),
   SETTINGS, AWARDS (achievements) and HELP (how linking works, also H). A
   strip along the top names them all and marks the one showing. Drawn over
   the frozen game by hud.ts; this module also owns the menu's tap/click
   input, since both share the layout. */

/** The screens, in paging order, and their names on the strip. */
export const PAGES: PausePage[] = ['stats', 'inventory', 'skills', 'settings', 'awards', 'help'];
const PAGE_NAMES: Record<PausePage, string> = { stats: 'STATS', inventory: 'BAG', skills: 'SKILLS', settings: 'SETTINGS', awards: 'AWARDS', help: 'HELP' };

const GOLD = '#ffd166', HI = '#eaf2ff', DIM = '#8ea3c2', FAINT = '#5d708f', BG = '#0a1120';

/** The page strip's height; each page draws below it. */
export const STRIP_H = 16;
/** The strip's page-turn arrows' width, at either end. */
const ARROW_W = 14;

/** Open the Esc menu on a page. */
export function openPause(page: PausePage = 'stats'): void {
  game.pause = { page, row: 0 };
  enterPage(page);
}

/** Show `page`, from its top. */
function enterPage(page: PausePage): void {
  const m = game.pause;
  if (!m) return;
  m.page = page;
  m.row = 0;
  if (page === 'skills') resetSkillScreen();
  if (page === 'settings') { settingsUi.sel = 0; closeKeys(); }
  if (page === 'awards') achUi.sel = 0;
  if (page === 'help') resetHelp();
}

/** Page left (-1) or right (+1), wrapping round. */
export function turnPage(d: -1 | 1): void {
  const m = game.pause;
  if (!m) return;
  const n = PAGES.length;
  enterPage(PAGES[(PAGES.indexOf(m.page) + d + n) % n]);
}

/** A settings key on its page: DONE (or Esc) resumes the game. */
export function pageSettingsKey(k: string): void {
  if (!keysUi.open && (k === 'escape' || (k === 'enter' && SETTING_ROWS[settingsUi.sel] === 'done'))) { game.pause = null; return; }
  settingsKey(k);
}

/* ---- the stats page ---- */

const ROW = 9, TOP = 52;
/** The list's column (stats, then gear) and the selected row's notes beside it. */
const LIST = { x: 6, w: 96 }, NOTE = { x: 108, w: 126 };

/** What each row of the stats page is, top to bottom. */
type StatRow = { kind: 'stat'; i: number } | { kind: 'worn'; slot: 'weapon' | 'armor' } | { kind: 'reset' };

/** The stats page's rows: the stats, what you wear, and (in dev mode) RESET,
 *  which refunds the stats. What you carry moved to its own tab. */
export function statRows(): StatRow[] {
  return [
    ...STAT_KEYS.map((_, i): StatRow => ({ kind: 'stat', i })),
    { kind: 'worn', slot: 'weapon' }, { kind: 'worn', slot: 'armor' },
    ...(dev.on ? [{ kind: 'reset' } as StatRow] : []),
  ];
}

/** A row's y: the gear sits a little apart from the stats above it. */
const rowY = (r: number): number => TOP + r * ROW + (r >= STAT_KEYS.length ? 4 : 0);

/** Z on a stats-page row: spend a point, take off what's worn, or (dev)
 *  reset the stats. */
export function spendRow(m: PauseMenu): void {
  const r = statRows()[m.row];
  if (!r) return;
  if (r.kind === 'stat') spendStat(STAT_KEYS[r.i]);
  else if (r.kind === 'worn') unequip(r.slot);
  else resetStats();
}

/** Slot and level only (the full name shows in the notes). */
const short = (i: GearItem): string => `${i.kind === 'weapon' ? 'WEAPON' : 'ARMOR'} LV.${i.lvl}`;

function rowLabel(r: StatRow): { label: string; col: string; value?: string } {
  if (r.kind === 'stat') return { label: STAT_INFO[STAT_KEYS[r.i]].name, col: DIM, value: `${statTotal(STAT_KEYS[r.i])}` };
  if (r.kind === 'worn') {
    const it = gear[r.slot];
    return { label: it ? short(it) : r.slot === 'weapon' ? 'NO WEAPON' : 'NO ARMOR', col: it ? HI : DIM };
  }
  return { label: 'RESET STATS', col: GOLD };
}

/** The notes on the selected row. */
function rowNote(r: StatRow | undefined): string {
  if (!r) return '';
  if (r.kind === 'stat') return `${STAT_INFO[STAT_KEYS[r.i]].name}: ${STAT_INFO[STAT_KEYS[r.i]].desc}${player.ap ? '. Z: spend a point' : ''}`;
  if (r.kind === 'reset') return 'Reset your stats: every point spent comes back as AP';
  const it = gear[r.slot];
  if (!it) return 'Nothing worn';
  return it.kind === 'weapon' ? `${it.name} Lv.${it.lvl}: ${Math.round(weaponWatt(it))} attack. Z: take off` : `${it.name} Lv.${it.lvl}: soaks ${Math.round(armorSoak(it) * 100)}% damage. Z: take off`;
}

function drawStats(m: PauseMenu): void {
  const { w, h } = game.view;
  text(ctx, `LV ${player.level}  HP ${fmtNum(player.hp)}/${fmtNum(player.hpMax)}  MP ${fmtNum(player.mp)}/${fmtNum(player.mpMax)}`, w / 2, STRIP_H + 5, 1, HI, 'center');
  // past the 100% cap, LUK's overflow shows as the crit damage it converts to
  const crit = `${Math.round(critChance() * 100)}%${critOverflow() ? ` x${critMult().toFixed(2)}` : ''}`;
  text(ctx, `ATT ${Math.round(player.war)}  CRIT ${crit}  EXP ${fmtNum(player.exp)}/${fmtNum(player.expNext)}`, w / 2, STRIP_H + 14, 1, HI, 'center');

  text(ctx, 'STATS', LIST.x + 2, TOP - 11, 1, GOLD, 'left');
  text(ctx, `AP ${player.ap}`, LIST.x + LIST.w - 2, TOP - 11, 1, player.ap ? GOLD : DIM, 'right');
  statRows().forEach((r, i) => {
    const y = rowY(i), { label, col, value } = rowLabel(r);
    if (m.row === i) { ctx.strokeStyle = GOLD; ctx.lineWidth = 1; ctx.strokeRect(LIST.x + 0.5, y - 1.5, LIST.w - 1, ROW); }
    text(ctx, label, LIST.x + 2, y, 1, col, 'left');
    if (value) text(ctx, value, LIST.x + 46, y, 1, HI, 'left');
    if (r.kind === 'stat' && player.ap) text(ctx, '+', LIST.x + LIST.w - 3, y, 1, GOLD, 'right');
  });

  // the selected row's notes, in a panel beside the list
  ctx.strokeStyle = '#4a5c7a'; ctx.lineWidth = 1;
  ctx.strokeRect(NOTE.x + 0.5, TOP - 3.5, NOTE.w - 1, h - TOP - 14);
  const note = rowNote(statRows()[m.row]).replace(/[^A-Za-z0-9 .\/:+%-]/g, ' ').replace(/ +/g, ' ').trim();
  wrap(note.toUpperCase(), Math.floor((NOTE.w - 8) / 6)).forEach((ln, i) => text(ctx, ln, NOTE.x + 4, TOP + i * ROW, 1, DIM, 'left'));
  text(ctx, 'Z SPEND  LEFT/RIGHT PAGE  ESC RESUME', w / 2, h - 9, 1, FAINT, 'center');
}

/** Greedy word wrap to lines of at most n characters. */
function wrap(s: string, n: number): string[] {
  const out: string[] = [];
  let cur = '';
  for (const word of s.split(' ')) {
    if (cur && cur.length + 1 + word.length > n) { out.push(cur); cur = word; }
    else cur = cur ? cur + ' ' + word : word;
  }
  if (cur) out.push(cur.length > n ? cur.slice(0, n - 1) + '.' : cur);
  return out;
}

/* ---- the inventory page ---- */

/** The grid's shape: 30 slots as 6 cells across, 5 down. The gap between
 *  rows carries each cell's label, so it is wider than a gutter. */
export const GRID = { cols: 6, rows: 5, cell: 16, gap: 7 };
/** The grid's box (screen space), centred under the strip. */
export function gridBox(): { x: number; y: number; w: number; h: number } {
  const { w } = game.view;
  const gw = GRID.cols * GRID.cell + (GRID.cols - 1) * GRID.gap;
  const gh = GRID.rows * GRID.cell + (GRID.rows - 1) * GRID.gap;
  return { x: Math.floor((w - gw) / 2), y: STRIP_H + 14, w: gw, h: gh };
}

/** The slot at grid index `i`, as a rectangle. */
function cellRect(i: number): { x: number; y: number; w: number; h: number } {
  const b = gridBox();
  const col = i % GRID.cols, row = Math.floor(i / GRID.cols);
  return {
    x: b.x + col * (GRID.cell + GRID.gap), y: b.y + row * (GRID.cell + GRID.gap),
    w: GRID.cell, h: GRID.cell,
  };
}

/** The one icon every item wears, until each kind gets its own art. */
function itemIcon(x: number, y: number): void {
  ctx.fillStyle = '#3a4c68'; ctx.fillRect(x + 3, y + 3, 10, 10);
  ctx.fillStyle = '#8ea3c2'; ctx.fillRect(x + 3, y + 3, 10, 2);
  ctx.strokeStyle = '#1b2637'; ctx.lineWidth = 1; ctx.strokeRect(x + 2.5, y + 2.5, 11, 11);
}

/** What a slot reads as, in the gap under its cell: a potion shows its kind,
 *  a piece of gear its level (the full name is in the line below the grid). */
const slotLabel = (i: number): string => {
  const s = inventory[i];
  if (!s) return '';
  return s.what === 'potion' ? s.potion.toUpperCase() : `L${s.gear.lvl}`;
};

/** The selected slot's full description, shown under the grid. */
function slotNote(i: number): string {
  const s = inventory[i];
  if (!s) return 'Empty slot';
  return s.what === 'potion'
    ? `${s.potion === 'hp' ? 'HP' : 'MP'} POTION x${s.count}: restores 40% ${s.potion.toUpperCase()}`
    : `${s.gear.name} Lv.${s.gear.lvl}: ${s.gear.kind === 'weapon' ? `${Math.round(weaponWatt(s.gear))} attack` : `soaks ${Math.round(armorSoak(s.gear) * 100)}% damage`}`;
}

function drawInventory(m: PauseMenu): void {
  const { w, h } = game.view, b = gridBox();
  text(ctx, `INVENTORY ${inventory.length}/${SLOTS}`, w / 2, STRIP_H + 5, 1, GOLD, 'center');
  for (let i = 0; i < SLOTS; i++) {
    const r = cellRect(i), on = m.row === i;
    ctx.fillStyle = '#0d1526'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = on ? GOLD : '#2e3d57'; ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    if (inventory[i]) itemIcon(r.x, r.y);
    const label = slotLabel(i);
    // the label sits in the gap under the cell, not inside it
    if (label) text(ctx, label, r.x + r.w / 2, r.y + r.h + 1, 1, on ? HI : DIM, 'center');
  }
  // the selected slot's name, in a line under the grid
  text(ctx, slotNote(m.row), w / 2, b.y + b.h + 12, 1, HI, 'center');
  text(ctx, 'UP/DOWN MOVE  Z WEARS  ESC RESUME', w / 2, h - 9, 1, FAINT, 'center');
}

/** The grid's cursor moving with the arrow keys, wrapping round the 30 slots. */
export function moveSlot(m: PauseMenu, d: -1 | 1): void {
  m.row = (m.row + d + SLOTS) % SLOTS;
}

/** Z on the inventory page: put the selected piece on (potions do nothing). */
export function wearSlot(m: PauseMenu): void {
  if (inventory[m.row]?.what === 'gear') { wear(m.row); m.row = Math.min(m.row, inventory.length - 1); }
}

/** X on the inventory page: throw the selected piece away. */
export function throwRow(m: PauseMenu): void {
  if (!inventory[m.row]) return;
  inventory.splice(m.row, 1);
  m.row = Math.min(m.row, Math.max(0, inventory.length - 1));
}

/* ---- the strip and the whole menu ---- */

/** Each page's tab on the strip (screen space): as wide as its name, with
 *  the strip's spare width shared out evenly. */
function tabRect(i: number): { x: number; y: number; w: number; h: number } {
  const names = PAGES.map((p) => textWidth(PAGE_NAMES[p]));
  const pad = Math.floor((game.view.w - 2 * ARROW_W - names.reduce((a, b) => a + b, 0)) / PAGES.length);
  let x = ARROW_W;
  for (let j = 0; j < i; j++) x += names[j] + pad;
  return { x, y: 2, w: names[i] + pad - 2, h: STRIP_H - 4 };
}

/** What a tap at (x, y) on the strip hits: a page-turn arrow or a page's tab. */
function stripAt(x: number, y: number): -1 | 1 | PausePage | null {
  if (y >= STRIP_H) return null;
  if (x < ARROW_W) return -1;
  if (x >= game.view.w - ARROW_W) return 1;
  const i = PAGES.findIndex((_, j) => { const r = tabRect(j); return x >= r.x && x < r.x + r.w + 2; });
  return i >= 0 ? PAGES[i] : null;
}

/** The strip: a tab per page (the one showing lit) between page-turn arrows. */
function drawStrip(m: PauseMenu): void {
  const { w } = game.view;
  ctx.fillStyle = BG; ctx.fillRect(0, 0, w, STRIP_H);
  PAGES.forEach((p, i) => {
    const r = tabRect(i), on = p === m.page;
    ctx.fillStyle = on ? '#16223a' : '#0d1526'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = on ? GOLD : '#2e3d57'; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    text(ctx, PAGE_NAMES[p], r.x + r.w / 2, r.y + 3, 1, on ? GOLD : DIM, 'center');
  });
  // a point waiting to be spent: a gold pip on its page's tab
  const pip = (p: PausePage): void => { const r = tabRect(PAGES.indexOf(p)); ctx.fillStyle = GOLD; ctx.fillRect(r.x + r.w - 4, r.y + 2, 2, 2); };
  if (player.ap && m.page !== 'stats') pip('stats');
  if (player.sp && m.page !== 'skills') pip('skills');
  text(ctx, '<', ARROW_W / 2, 5, 1, HI, 'center');
  text(ctx, '>', w - ARROW_W / 2, 5, 1, HI, 'center');
}

export function drawPause(): void {
  const m = game.pause!;
  const { w, h } = game.view;
  ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);
  if (m.page === 'stats') drawStats(m);
  else if (m.page === 'inventory') drawInventory(m);
  else if (m.page === 'skills') drawSkillScreen();
  else if (m.page === 'settings') drawSettings(w, h, true);
  else if (m.page === 'awards') drawAchievements(w, h, STRIP_H);
  else drawHelp(STRIP_H);
  drawStrip(m); // last, over the pages' own dimming
}

/** Tap/click: the strip turns pages; on the stats page a tap selects a row and
 *  tapping the selected row spends; the settings page takes taps as it does
 *  on its own. */
export function bindMenuClicks(canvas: HTMLCanvasElement): void {
  canvas.addEventListener('pointerdown', (e) => {
    const m = game.pause;
    if (!m) return;
    const b = canvas.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width * game.view.w, y = (e.clientY - b.top) / b.height * game.view.h;
    const hit = stripAt(x, y);
    if (hit === -1 || hit === 1) { turnPage(hit); return; }
    if (hit) { enterPage(hit); return; }
    if (m.page === 'settings') { settingsTap(x, y, game.view.w, game.view.h, pageSettingsKey); return; }
    if (m.page !== 'stats' || x < LIST.x || x >= LIST.x + LIST.w) return;
    const row = statRows().findIndex((_, i) => y >= rowY(i) - 1.5 && y < rowY(i) - 1.5 + ROW);
    if (row < 0) return;
    if (m.row === row) spendRow(m);
    else m.row = row;
  });
}
