// The crossbow held at 45° (the idle), as drawn in src/layered.ts's XBOW_45.
// The stock drops from the fist at a right-down slope, so the prod hangs low
// and forward, past the feet. The other poses grip the level XBOW beside it.
// Run `node xbow.mjs` to print the grid and its run-length form.
import { writeFileSync } from 'node:fs';
import { png, hex } from './png.mjs';

/** A crossbow whose stock runs down-forward at `slope`, gripped at `gripT`
 *  along a stock `len` long, with a prod `R` px wide bowed forward at the nose. */
export function xbow({ len, slope, R, gripT }) {
  const S = 24, g = Array.from({ length: S }, () => Array(S).fill('.'));
  const O = 6, set = (x, y, c) => { x = Math.round(x) + O; y = Math.round(y) + O; if (x < 0 || y < 0 || x >= S || y >= S) return; g[y][x] = c; };
  const at = (t) => [t, Math.round(t * slope)];
  const nl = Math.hypot(1, slope), dir = [1 / nl, slope / nl], perp = [slope / nl, -1 / nl];
  const N = at(len), B = [N[0] - 1.2 * dir[0], N[1] - 1.2 * dir[1]];
  // string, set back from the prod
  for (let s = -R + 1; s <= R - 1; s += 0.25) set(B[0] - 1.4 * dir[0] + s * perp[0], B[1] - 1.4 * dir[1] + s * perp[1], 'x');
  // stock, two rows thick, and the prod bowed forward in the middle
  for (let t = 0; t <= len; t++) { const [x, y] = at(t); set(x, y, 'k'); set(x, y + 1, 'K'); }
  for (let s = -R; s <= R; s += 0.25) { const bow = 1 - (s / R) ** 2; set(B[0] + bow * 1.2 * dir[0] + s * perp[0], B[1] + bow * 1.2 * dir[1] + s * perp[1], 'g'); }
  // outlines: the stock gets q, the prod gets z
  const snap = g.map((r) => r.slice());
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (snap[y][x] === '.') {
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => snap[y + b]?.[x + a]);
    if (nb.includes('k') || nb.includes('K')) g[y][x] = 'q';
    else if (nb.includes('g')) g[y][x] = 'z';
  }
  const [gx, gy] = at(gripT);
  return { g, grip: [gx + O - 1, gy + O] }; // the fist sits a pixel back of the stock
}

/** Trim to the drawn box, so the cel is only what's on screen. */
export function trim(g, grip) {
  let t = 99, l = 99, b = -1, r = -1;
  g.forEach((row, y) => row.forEach((c, x) => { if (c !== '.') { t = Math.min(t, y); l = Math.min(l, x); b = Math.max(b, y); r = Math.max(r, x); } }));
  return { rows: g.slice(t, b + 1).map((row) => row.slice(l, r + 1).join('')), grip: [grip[0] - l, grip[1] - t] };
}

/** The run-length rows src/layered.ts stores. */
export const pack = (row) => [...row.matchAll(/(.)\1*/g)].map((m) => (m[0].length > 1 ? m[0].length + m[1] : m[1])).join(' ');

if (process.argv[1]?.endsWith('xbow.mjs')) {
  const { g, grip } = xbow({ len: 8, slope: 1, R: 4, gripT: 3 });
  const { rows, grip: at } = trim(g, grip);
  console.log(`grip ${JSON.stringify(at)}  ${rows[0].length}x${rows.length}`);
  console.log(rows.join('\n'));
  console.log('\n// src/layered.ts\nconst XBOW_45 = cel(0, 0, [\n' + rows.map((r) => `  '${pack(r)}',`).join('\n') + '\n]);');
  const Z = 8, px = Buffer.alloc(rows[0].length * rows.length * Z * Z * 4);
  const PAL = { q: '#3a2a20', k: '#8a5a34', K: '#6a4426', x: '#cfd8e0', z: '#4e3a2e', g: '#b8c4d0' };
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    for (let a = 0; a < Z; a++) for (let b = 0; b < Z; b++) {
      const X = x * Z + b, Y = y * Z + a, i = ((Y * rows[0].length * Z) + X) * 4;
      px.set([...hex(PAL[ch] ?? '#ff00ff'), 255], i);
    }
  }));
  writeFileSync(new URL('./xbow.png', import.meta.url), png(rows[0].length, rows.length, px));
}
