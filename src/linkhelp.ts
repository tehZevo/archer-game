import { ctx } from './canvas';
import { SKILLS } from './config';
import type { SkillKey } from './types';
import { game } from './state';
import { text } from './font';
import { ICON, skillIcon } from './icons';
import { wrap } from './util';

/* ============================================================
   HELP (the Esc menu's last page, also H)
   Two views: how linking works, in a few lines, and the SKILL LINKS
   list: every skill and, beside it, the skills it links into
   (SKILLS[k].linksInto), each shown by its icon, so you can read a
   combo chain at a glance. Z flips between them.
   ============================================================ */

export const helpUi = { list: false, sel: 0 };

/** Back to the explanation, list scrolled to the top. */
export const resetHelp = (): void => { helpUi.list = false; helpUi.sel = 0; };

/** The skills that can start a link (they have a linksInto list): every skill
 *  with links, not just the keyed ones, so the air forms and upgrades show too. */
export const linkable = (): SkillKey[] =>
  (Object.keys(SKILLS) as SkillKey[]).filter((k) => (SKILLS[k].linksInto?.length ?? 0) > 0);

/** How linking works, a paragraph per rule (see startLinks / pay in skills.ts
 *  and landFervor in combat.ts). */
export const HELP_LINES = [
  'A LINK is the next skill you fire off the cast you are in. Z lists what links into what.',
  'It fires as the cast reaches its recovery and skips it, so a combo beats two solo casts.',
  'One link per cast: the next cast starts a fresh chain.',
  'Each link takes 1s off Crystal Tide, Rising Arrows and Rush Toss, and charges Electric Blitz.',
  'Once Fervor is learned, a link that hits banks a Fervor stack.',
];

/** Z flips between the explanation and the list; Up/Down scroll the list. */
export function helpKey(k: 'up' | 'down' | 'enter'): void {
  if (k === 'enter') { helpUi.list = !helpUi.list; return; }
  if (!helpUi.list) return;
  const n = linkable().length;
  if (k === 'up') helpUi.sel = (helpUi.sel + n - 1) % n;
  if (k === 'down') helpUi.sel = (helpUi.sel + 1) % n;
}

const GOLD = '#ffd166', DIM = '#8ea3c2', FAINT = '#5d708f';
const ROW = 14;

/** Draw the page below the menu's strip (`top`). */
export function drawHelp(top: number): void {
  const { w, h } = game.view;
  text(ctx, helpUi.list ? 'SKILL LINKS' : 'LINKING', w / 2, top + 5, 1, GOLD, 'center');
  text(ctx, helpUi.list ? 'UP/DOWN SCROLL  Z BACK  LEFT/RIGHT PAGE' : 'Z LINK LIST  LEFT/RIGHT PAGE', w / 2, h - 9, 1, FAINT, 'center');
  if (helpUi.list) drawList(top + 22);
  else drawRules(top + 20);
}

/** The rules, wrapped to the screen, a gap between each. */
function drawRules(y: number): void {
  const cols = Math.floor((game.view.w - 16) / 6);
  for (const para of HELP_LINES) {
    for (const ln of wrap(para.toUpperCase(), cols)) { text(ctx, ln, 8, y, 1, DIM, 'left'); y += 9; }
    y += 4;
  }
}

/** Each linkable skill (icon, name) and the icons of the skills it links into. */
function drawList(y0: number): void {
  const { w, h } = game.view;
  const rows = linkable();
  const vis = Math.floor((h - y0 - 14) / ROW);
  const first = Math.max(0, Math.min(helpUi.sel - Math.floor(vis / 2), rows.length - vis));
  rows.slice(first, first + vis).forEach((k, vi) => {
    const y = y0 + vi * ROW, sel = first + vi === helpUi.sel;
    if (sel) { ctx.fillStyle = '#16223a'; ctx.fillRect(6, y - 4, w - 12, ROW - 1); ctx.strokeStyle = GOLD; ctx.lineWidth = 1; ctx.strokeRect(6.5, y - 3.5, w - 13, ROW - 2); }
    // the skill: its icon and name on the left
    ctx.drawImage(skillIcon(k), 8, y - 4);
    text(ctx, SKILLS[k].name.toUpperCase(), 21, y, 1, sel ? GOLD : DIM, 'left');
    // ...and the skills it links into, as icons, on the right
    const links = SKILLS[k].linksInto ?? [];
    let lx = w - 10;
    for (let i = links.length - 1; i >= 0; i--) {
      ctx.drawImage(skillIcon(links[i]), lx - ICON, y - 4);
      lx -= ICON + 1;
    }
    text(ctx, '>', w - 10 - links.length * (ICON + 1) - 5, y, 1, GOLD, 'right');
  });
}
