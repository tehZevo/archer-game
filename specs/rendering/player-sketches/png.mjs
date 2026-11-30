// Minimal RGBA PNG writer + grid helpers for the idle candidates.
import { crc32, deflateSync } from 'node:zlib';

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td) >>> 0);
  return Buffer.concat([len, td, crc]);
}

export function png(w, h, px) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

export const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

/** Check every frame is W x H. */
export function check(name, frames, W, H) {
  frames.forEach((f, i) => {
    if (f.length !== H) throw new Error(`${name}[${i}] has ${f.length} rows`);
    f.forEach((r, y) => { if (r.length !== W) throw new Error(`${name}[${i}] row ${y} is ${r.length}: "${r}"`); });
  });
}

/** Change cells: [row, col, letters]. */
export function poke(g, cells) {
  const f = g.slice();
  for (const [row, col, s] of cells) f[row] = f[row].slice(0, col) + s + f[row].slice(col + s.length);
  return f;
}

/** Move rows [0, upto) down one pixel (the rows below kept); a blank row on top. */
export const sink = (g, upto) => ['.'.repeat(g[0].length), ...g.slice(0, upto), ...g.slice(upto + 1)];

/** Row from run-length tokens: "3. D 2u K" -> "...DuuK" (a bare letter is one cell). */
export const rle = (s) => s.trim().split(/\s+/).map((t) => { const m = /^(\d+)(.)$/.exec(t); return m ? m[2].repeat(+m[1]) : t; }).join('');
