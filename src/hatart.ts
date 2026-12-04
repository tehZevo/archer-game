import { fillRect, newGrid, type Grid } from './grid';

/* ============================================================
   HATS
   The hats a town stylist sells (look.hat: 0 is none, then these
   in order). A hat is its own layer over the head, drawn at the head's
   anchor (layered.ts), so the sprite needs no copy per hat. Each is
   authored facing right: `left` and `top` place its first column and
   row in head pixels; never above head row -5, so it stays on the
   stacking canvas in every pose. Baked to PNG with the rest of the
   scenery (artsheets.ts: hat/<n>).
   Hats are hidden while climbing (seen from behind; #691 gives them
   back views).
   ============================================================ */

export interface HatDef { name: string; price: number; pal: Record<string, string>; rows: string[]; left: number; top: number }

const OUT = '#1b2235';

export const HATS: HatDef[] = [
  { name: 'STRAW HAT', price: 500, pal: { y: '#e8c870', Y: '#c8a048', r: '#c8443a' }, left: -3, top: -1, rows: [
    '........oooooooo......',
    '.......oyyyyyyyyo.....',
    '......oYyyyyyyyyyo....',
    '......orrrrrrrrrro....',
    '...ooYyyyyyyyyyyyyoo..',
    '.ooyyyyyyyyyyyyyyyyyyo',
    'oYYyyyyyyyyyyyyyyyyyyo',
    '.ooooooooooooooooooooo',
  ] },
  { name: 'CAP', price: 1500, pal: { b: '#3a6ad0', B: '#284a98', w: '#ffffff' }, left: 2, top: -1, rows: [
    '....oooooooo......',
    '..oobbbwbbbboo....',
    '.oBbbbbbbbbbbbo...',
    'oBbbbbbbbbbbbbbo..',
    'oBbbbbbbbbbbbbbo..',
    'oooooooooooooBBBBo',
    '.............oooo.',
  ] },
  { name: 'TOP HAT', price: 4000, pal: { k: '#2a2d3a', K: '#45495a', r: '#a8303a' }, left: 2, top: -5, rows: [
    '...oooooooo...',
    '...oKkkkkko...',
    '...oKkkkkko...',
    '...oKkkkkko...',
    '...oKkkkkko...',
    '...orrrrrro...',
    '...oKkkkkko...',
    '.ooKkkkkkkkoo.',
    'oKkkkkkkkkkkko',
    '.oooooooooooo.',
  ] },
  { name: 'WIZARD HAT', price: 10000, pal: { b: '#4a4ab8', B: '#34348a', y: '#ffd166' }, left: -1, top: -5, rows: [
    '.oo................',
    'obbo...............',
    '.oBbo..............',
    '..oBbo.............',
    '...oBbbo...........',
    '...oBbbybo.........',
    '..oBbbbbbbbo.......',
    '..oBbbbbbbybbo.....',
    '.oBbbbbbbbbbbbbo...',
    'oyyyyyyyyyyyyyyyyyo',
    '.ooooooooooooooooo.',
  ] },
  { name: 'CROWN', price: 25000, pal: { y: '#ffd166', Y: '#c9952f', r: '#e0405a', b: '#5ab0ff' }, left: 1, top: -2, rows: [
    '..o.....o.....o.',
    '.oyo...oyo...oyo',
    '.oyyo.oyyyo.oyyo',
    '.oyyyyyyyyyyyyyo',
    '.oyrryyybyyyrryo',
    '.oYYYYYYYYYYYYYo',
    '.ooooooooooooooo',
  ] },
];

/** Hat `n` (1 = the first in HATS) as pixels. */
export function hatGrid(n: number): Grid {
  const h = HATS[n - 1], { rows } = h, all: Record<string, string> = { o: OUT, ...h.pal };
  const g = newGrid(rows[0].length, rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (all[ch]) fillRect(g, x, y, 1, 1, all[ch]); }));
  return g;
}
