import { confirmed, pressed } from './input';
import { POTION_HEAL } from './economy';
import { critChance, critMult, critOverflow } from './combat';
import { ctx } from './canvas';
import { art } from './artsheets';
import { game, player } from './state';
import { dev, resetStats } from './dev';
import { spendStat, STAT_INFO, STAT_KEYS, statTotal, recalcStats } from './progress';
import { armorDef, gear, wear, weaponWatt } from './gear';
import type { GearKind } from './gear';
import { SLOTS, inventory } from './inventory';
import type { Item } from './inventory';
import { arrowsFree, settingsKey, settingsTap, settingsUi, SETTING_ROWS, stepSetting } from './settings';
import { drawSettings } from './settingsdraw';
import { achUi, ACHIEVEMENTS } from './achievements';
import { drawAchievements } from './achdraw';
import { closeKeys, keysUi } from './keys';
import { drawSkillScreen, resetSkillScreen, skillScreen, tabSkills, visibleTabs } from './skillscreen';
import { drawHelp, helpUi, isList, linkable, resetHelp, TOPICS } from './linkhelp';
import { text, textWidth } from './font';
import { fmtNum } from './util';
import { navDown, navTab, navUp, type Layer, type Nav } from './nav';
import { shop, shopTap } from './economy';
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

/* ---- the page's stack of layers (see nav.ts) ----
   Bottom to top: the page's list, its own tab row (the skills page's
   job tiers), and the page strip on top of every page. Each layer is a
   view onto where that page keeps its selection, so the arrow keys
   drive the page exactly as they always did. */

/** The page strip: Left/Right pick a page. */
const stripLayer = (): Layer => ({
  count: () => PAGES.length,
  get: () => PAGES.indexOf(game.pause!.page),
  set: (i) => enterPage(PAGES[i]),
  tabs: true,
});

/** The skills page's job tiers, between its list and the strip. Past the
 *  first or last tier, Left/Right hand over to the page strip. */
const tierLayer = (): Layer => ({
  count: () => visibleTabs().length,
  get: () => visibleTabs().indexOf(skillScreen.tab),
  set: (i) => { skillScreen.tab = visibleTabs()[i]; skillScreen.sel = 0; },
  tab: (d) => {
    const t = visibleTabs(), at = Math.max(0, t.indexOf(skillScreen.tab));
    if (at + d < 0 || at + d >= t.length) turnPage(d);
    else { skillScreen.tab = t[at + d]; skillScreen.sel = 0; }
  },
  tabs: true,
});

/** The help page's topic column, between its list and the page strip. It runs
 *  down the page, so Up/Down pick a topic and Left/Right do too. */
const topicLayer = (): Layer => ({
  count: () => TOPICS.length,
  get: () => helpUi.tab,
  set: (i) => { helpUi.tab = i; helpUi.sel = 0; },
  // past the first or last topic, Left/Right hand over to the page strip
  tab: (d) => {
    const t = helpUi.tab + d;
    if (t < 0 || t >= TOPICS.length) turnPage(d);
    else { helpUi.tab = t; helpUi.sel = 0; }
  },
  tabs: true,
  vertical: true,
});

/** The page's list: Up/Down pick a row. */
function listLayer(m: PauseMenu): Layer {
  switch (m.page) {
    case 'stats': return { count: () => statRows().length, get: () => m.row, set: (i) => m.row = i };
    case 'inventory': return { count: () => SLOT_COUNT, get: () => m.row, set: (i) => m.row = i };
    case 'skills': return { count: () => tabSkills(skillScreen.tab).length, get: () => skillScreen.sel, set: (i) => skillScreen.sel = i };
    case 'settings': return {
      count: () => SETTING_ROWS.length, get: () => settingsUi.sel, set: (i) => settingsUi.sel = i,
      // a row with a value steps it; one without lets Left/Right turn the page
      tab: (d) => { if (arrowsFree()) turnPage(d); else stepSetting(SETTING_ROWS[settingsUi.sel], d); },
    };
    case 'awards': return { count: () => ACHIEVEMENTS.length, get: () => achUi.sel, set: (i) => achUi.sel = i };
    // the help page's list only exists on the topic that has one
    default: return { count: () => (isList() ? linkable().length : 0), get: () => helpUi.sel, set: (i) => helpUi.sel = i };
  }
}

/** The page's layers, bottom (its list) first. */
export const stack = (m: PauseMenu): Nav => {
  const layers = m.page === 'skills' ? [listLayer(m), tierLayer(), stripLayer()]
    : m.page === 'help' ? [listLayer(m), topicLayer(), stripLayer()]
    : [listLayer(m), stripLayer()];
  // clamp: a stale layer index from a taller page must not run off the end
  return { layers, layer: Math.min(m.layer ?? 0, layers.length - 1) };
};

/** One arrow key on the page's stack. The row moves through the layer's own
 *  setter; only the cursor's layer needs writing back. */
export function move(m: PauseMenu, k: 'up' | 'down' | 'left' | 'right'): void {
  const n = stack(m);
  if (k === 'up') navUp(n);
  else if (k === 'down') navDown(n);
  else navTab(n, k === 'left' ? -1 : 1);
  m.layer = n.layer;
}

/** Open the Esc menu on a page. */
export function openPause(page: PausePage = 'stats'): void {
  game.pause = { page, row: 0, layer: 0 };
  enterPage(page);
}

/** Show `page`, from its top. */
function enterPage(page: PausePage): void {
  const m = game.pause;
  if (!m) return;
  m.page = page;
  m.row = 0;
  m.layer = 0;
  m.menu = null;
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

/** A settings key on its page: Esc resumes the game. */
export function pageSettingsKey(k: string): void {
  if (!keysUi.open && k === 'escape') { game.pause = null; return; }
  settingsKey(k);
}

/* ---- the stats page ---- */

const ROW = 9, TOP = 52;
/** The list's column (stats, then gear) and the selected row's notes beside it. */
const LIST = { x: 6, w: 96 }, NOTE = { x: 108, w: 126 };

/** What each row of the stats page is, top to bottom. */
type StatRow = { kind: 'stat'; i: number } | { kind: 'reset' };

/** The stats page's rows: the stats, plus (in dev mode) RESET, which refunds
 *  them. What you wear and carry lives on the BAG page. */
export function statRows(): StatRow[] {
  return [
    ...STAT_KEYS.map((_, i): StatRow => ({ kind: 'stat', i })),
    ...(dev.on ? [{ kind: 'reset' } as StatRow] : []),
  ];
}

/** A row's y: the gear sits a little apart from the stats above it. */
const rowY = (r: number): number => TOP + r * ROW + (r >= STAT_KEYS.length ? 4 : 0);

/** Z on a stats-page row: spend a point, or (dev) reset the stats. */
export function spendRow(m: PauseMenu): void {
  const r = statRows()[m.row];
  if (!r) return;
  if (r.kind === 'stat') spendStat(STAT_KEYS[r.i]);
  else resetStats();
}

function rowLabel(r: StatRow): { label: string; col: string; value?: string } {
  if (r.kind === 'stat') return { label: STAT_INFO[STAT_KEYS[r.i]].name, col: DIM, value: `${statTotal(STAT_KEYS[r.i])}` };
  return { label: 'RESET STATS', col: GOLD };
}

/** The notes on the selected row. */
function rowNote(r: StatRow | undefined): string {
  if (!r) return '';
  if (r.kind === 'stat') return `${STAT_INFO[STAT_KEYS[r.i]].name}: ${STAT_INFO[STAT_KEYS[r.i]].desc}${player.ap ? '. Z: spend a point' : ''}`;
  return 'Reset your stats: every point spent comes back as AP';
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
  text(ctx, 'ESC RESUME', w / 2, h - 9, 1, FAINT, 'center');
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

/* ---- the bag page: what you wear, then what you carry ----
   One list of slots: the weapon and armour you wear across the top, then the
   30-slot grid of spares below. The cursor walks all of them, and Z means the
   same thing anywhere: this piece goes on, and what it replaces takes the
   freed slot. Taking a worn piece off needs a free grid slot, which is why
   the two live on the same screen. */

/** The worn slots, left to right. */
const WORN: GearKind[] = ['weapon', 'armor'];
/** How many of the page's slots are the pair you wear (the rest is the grid). */
export const WORN_SLOTS = WORN.length;
/** The page's slots: the two you wear, then the grid's 30. */
export const SLOT_COUNT = WORN_SLOTS + SLOTS;

const CELL = 14, GAP = 6, COLS = 6, ROWS = 5;
/** The space between the two worn cells, wide enough for their labels. */
const WORN_GAP = 40;

/** A rectangle in screen space. */
interface Box { x: number; y: number; w: number; h: number }

/** The worn pair's box, centred under the strip. */
function wornBox(): Box {
  const { w } = game.view;
  const gw = WORN_SLOTS * CELL + (WORN_SLOTS - 1) * WORN_GAP;
  return { x: Math.floor((w - gw) / 2), y: STRIP_H + 14, w: gw, h: CELL };
}

/** The grid's box, below them. */
function gridBox(): Box {
  const { w } = game.view;
  const gw = COLS * CELL + (COLS - 1) * GAP;
  const gh = ROWS * CELL + (ROWS - 1) * GAP;
  return { x: Math.floor((w - gw) / 2), y: STRIP_H + 40, w: gw, h: gh };
}

/** The page's slot at cursor `i`, as a rectangle. */
function slotRect(i: number): Box {
  if (i < WORN_SLOTS) {
    const b = wornBox();
    return { x: b.x + i * (CELL + WORN_GAP), y: b.y, w: CELL, h: CELL };
  }
  const b = gridBox(), g = i - WORN_SLOTS;
  return {
    x: b.x + (g % COLS) * (CELL + GAP), y: b.y + Math.floor(g / COLS) * (CELL + GAP),
    w: CELL, h: CELL,
  };
}

/** What the cursor's slot holds. A worn piece and a grid piece are the same
 *  kind of thing here, which is what lets Z do one job on any of them. */
const slotItem = (i: number): Item | null =>
  i < WORN_SLOTS ? (gear[WORN[i]] && { what: 'gear', gear: gear[WORN[i]]! }) : inventory[gridSlot(i)] ?? null;

/** The grid slot a cursor below the worn pair points at. */
const gridSlot = (i: number): number => i - WORN_SLOTS;

/** The one icon every item wears, until each kind gets its own art. */
function itemIcon(x: number, y: number, item: Item): void {
  // each tier of potion wears its own icon, sized to the tier (see #726)
  if (item.what === 'potion') { ctx.drawImage(art(`potion/${item.potion}/${item.tier}`), x + 1, y + 1); return; }
  ctx.fillStyle = '#3a4c68'; ctx.fillRect(x + 3, y + 3, 8, 8);
  ctx.fillStyle = '#8ea3c2'; ctx.fillRect(x + 3, y + 3, 8, 2);
  ctx.strokeStyle = '#1b2637'; ctx.lineWidth = 1; ctx.strokeRect(x + 2.5, y + 2.5, 9, 9);
}

/** What a slot reads as, in the gap under its cell. The worn pair name the
 *  slot they fill; a stack shows its kind, a spare its level. */
const slotLabel = (i: number): string => {
  if (i < WORN_SLOTS) return WORN[i].toUpperCase();
  const s = inventory[gridSlot(i)];
  if (!s) return '';
  return s.what === 'potion' ? `${s.potion.toUpperCase()} ${s.tier.toUpperCase()}` : s.what === 'trophy' ? `x${s.count}` : `L${s.gear.lvl}`;
};

/** The selected slot's full description, shown under the grid. */
function slotNote(i: number): string {
  const s = slotItem(i);
  if (!s) return i < WORN_SLOTS ? `${WORN[i].toUpperCase()}: nothing worn` : 'Empty slot';
  if (s.what === 'potion') return `${s.tier.toUpperCase()} ${s.potion === 'hp' ? 'HP' : 'MP'} POTION x${s.count}: restores ${POTION_HEAL[s.tier]} ${s.potion.toUpperCase()}`;
  if (s.what === 'trophy') return `${s.trophy.toUpperCase()} x${s.count}: a misc`;
  return `${s.gear.name} Lv.${s.gear.lvl}: ${s.gear.kind === 'weapon' ? `${Math.round(weaponWatt(s.gear))} attack` : `DEF ${Math.round(armorDef(s.gear))}`}${i < WORN_SLOTS ? '. Z: take off' : ''}`;
}

function drawBag(m: PauseMenu): void {
  const { w, h } = game.view, b = gridBox();
  text(ctx, `INVENTORY ${inventory.length}/${SLOTS}`, w / 2, STRIP_H + 5, 1, GOLD, 'center');
  for (let i = 0; i < SLOT_COUNT; i++) {
    const r = slotRect(i), on = m.row === i;
    ctx.fillStyle = '#0d1526'; ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = on ? GOLD : '#2e3d57'; ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    const item = slotItem(i);
    if (item) itemIcon(r.x, r.y, item);
    const label = slotLabel(i);
    // the label sits in the gap under the cell, not inside it
    if (label) text(ctx, label, r.x + r.w / 2, r.y + r.h + 1, 1, on ? HI : DIM, 'center');
  }
  // the selected slot's name, in a line under the grid
  text(ctx, slotNote(m.row), w / 2, b.y + b.h + 12, 1, HI, 'center');
  text(ctx, m.menu ? 'ESC CLOSES' : 'ESC RESUME', w / 2, h - 9, 1, FAINT, 'center');
  if (m.menu) drawItemMenu(m);
}

/** The item menu, a small box of options hanging under its slot's cell. */
function drawItemMenu(m: PauseMenu): void {
  const opts = menuOptions(m.menu!.slot), b = menuRect(m.menu!.slot, opts.length);
  ctx.fillStyle = '#101a2e'; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1; ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
  opts.forEach((o, i) => {
    const y = b.y + 2 + i * MENU_ROW, on = m.menu!.sel === i;
    if (on) { ctx.fillStyle = '#16223a'; ctx.fillRect(b.x + 1, y - 2, b.w - 2, MENU_ROW - 1); }
    text(ctx, o, b.x + b.w / 2, y, 1, on ? GOLD : DIM, 'center');
  });
}

/** The cursor moving with the arrow keys, wrapping round every slot. */
export function moveSlot(m: PauseMenu, d: -1 | 1): void {
  m.row = (m.row + d + SLOT_COUNT) % SLOT_COUNT;
}

/* ---- the bag page's item menu ----
   Z on a slot opens a short menu over it: the piece goes on (gear only),
   gets thrown away, or the menu closes. Four keys, no fifth. */

/** The menu's options for the slot it sits on: gear can go on, anything can
 *  be tossed, and CANCEL closes. A worn piece is already on, so it has two. */
export function menuOptions(i: number): string[] {
  const s = slotItem(i);
  if (!s) return [];
  const out: string[] = [];
  if (i >= WORN_SLOTS && s.what === 'gear') out.push('EQUIP');
  out.push('TOSS');
  out.push('CANCEL');
  return out;
}

/** Z on a slot with a piece in it: open the menu over that slot. */
export function openMenu(m: PauseMenu): void {
  if (!slotItem(m.row)) return;
  m.menu = { slot: m.row, sel: 0 };
}

/** The menu's box, hanging under its slot's cell and kept on screen. */
const MENU_W = 48, MENU_ROW = 11;
export function menuRect(i: number, n: number): Box {
  const r = slotRect(i), { w, h } = game.view;
  const bh = n * MENU_ROW + 3;
  return {
    x: Math.min(Math.max(Math.round(r.x + r.w / 2 - MENU_W / 2), 2), w - MENU_W - 2),
    y: Math.min(r.y + r.h + 3, h - bh - 14), w: MENU_W, h: bh,
  };
}

/** The option the menu's cursor is on. */
export const menuPick = (m: PauseMenu): string => menuOptions(m.menu!.slot)[m.menu!.sel];

/** Run the picked option and close. Tossing a worn piece leaves you bare. */
export function menuApply(m: PauseMenu): void {
  const i = m.menu!.slot, equip = menuPick(m) === 'EQUIP';
  if (equip) wear(gridSlot(i));
  else {
    if (i < WORN_SLOTS) gear[WORN[i]] = null;
    else inventory.splice(gridSlot(i), 1);
    recalcStats();
  }
  m.menu = null;
  // the piece going on emptied this slot, so keep the cursor on a filled one
  m.row = Math.min(m.row, WORN_SLOTS + inventory.length - 1);
}

/** The open menu's keys: Up/Down move its cursor, Z runs, Esc closes. */
export function menuInput(m: PauseMenu): void {
  const n = menuOptions(m.menu!.slot).length;
  if (pressed('up')) m.menu!.sel = (m.menu!.sel + n - 1) % n;
  else if (pressed('down')) m.menu!.sel = (m.menu!.sel + 1) % n;
  else if (confirmed()) menuApply(m);
  else if (pressed('escape')) m.menu = null;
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

/** The strip: a tab per page between page-turn arrows. The page showing wears
 *  an underline; when the cursor has climbed up here it wears a box (see nav.ts). */
function drawStrip(m: PauseMenu): void {
  const { w } = game.view;
  ctx.fillStyle = BG; ctx.fillRect(0, 0, w, STRIP_H);
  const boxed = m.layer === stack(m).layers.length - 1;
  PAGES.forEach((p, i) => {
    const r = tabRect(i), on = p === m.page;
    ctx.fillStyle = on ? '#16223a' : '#0d1526'; ctx.fillRect(r.x, r.y, r.w, r.h);
    if (on) {
      // the page showing wears an underline; the cursor's box sits on top of it
      ctx.fillStyle = GOLD; ctx.fillRect(r.x + 2, r.y + r.h - 1, r.w - 4, 1);
      if (boxed) { ctx.strokeStyle = GOLD; ctx.lineWidth = 1; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); }
    }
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
  else if (m.page === 'inventory') drawBag(m);
  else if (m.page === 'skills') drawSkillScreen(m);
  else if (m.page === 'settings') drawSettings(w, h, true);
  else if (m.page === 'awards') drawAchievements(w, h, STRIP_H);
  else drawHelp(m, STRIP_H);
  drawStrip(m); // last, over the pages' own dimming
}

/** Tap/click: the strip turns pages; on the stats page a tap selects a row and
 *  tapping the selected row spends; the settings page takes taps as it does
 *  on its own. The town windows share the canvas, so their clicks arrive here too. */
export function bindMenuClicks(canvas: HTMLCanvasElement): void {
  canvas.addEventListener('pointerdown', (e) => {
    const b = canvas.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width * game.view.w, y = (e.clientY - b.top) / b.height * game.view.h;
    if (shop.open) { shopTap(x, y); return; }
    const m = game.pause;
    if (!m) return;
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
