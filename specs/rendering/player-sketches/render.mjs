// Render every candidate: preview.png (each frame x8, one row per candidate,
// with a 1x in-game-size copy) and preview.html (animated, x6 and x2).
import { writeFileSync } from 'node:fs';
import { check, hex, png } from './png.mjs';

const Z = 8, GAP = 4;
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['big', 'emo'];
const cands = [];
for (const n of names) { const m = await import(`./${n}.mjs`); cands.push({ W: 20, H: 28, OX: 0, ...m }); check(n, m.FRAMES, m.W ?? 20, m.H ?? 28); }
// Candidates may draw on a bigger canvas (hair past the frame): OX is where
// their 20-wide body starts, and everyone stands on the same floor.
const W = Math.max(...cands.map((c) => c.W)), H = Math.max(...cands.map((c) => c.H)), OXM = Math.max(...cands.map((c) => c.OX));

const cols = Math.max(...cands.map((c) => c.FRAMES.length));
const cw = W * Z + GAP * Z, rh = H * Z + GAP * Z;
const IW = cols * cw + W * 2 + GAP * 2, IH = cands.length * rh;
const px = Buffer.alloc(IW * IH * 4);
const BG = hex('#2a2f45');
for (let i = 0; i < IW * IH; i++) px.set([...BG, 255], i * 4);
function put(x, y, rgb) { if (x >= 0 && y >= 0 && x < IW && y < IH) px.set([...rgb, 255], (y * IW + x) * 4); }
cands.forEach((c, ci) => {
  const draw = (f, ox, oy, z) => f.forEach((row, y) => [...row].forEach((ch, x) => {
    if (ch === '.') return;
    const col = c.PAL[ch]; if (!col) throw new Error(`no colour ${ch}`);
    for (let a = 0; a < z; a++) for (let b = 0; b < z; b++) put(ox + x * z + b, oy + y * z + a, hex(col));
  }));
  const dx = OXM - c.OX, dy = H - c.H;
  c.FRAMES.forEach((f, fi) => draw(f, fi * cw + GAP * Z / 2 + dx * Z, ci * rh + GAP * Z / 2 + dy * Z, Z));
  draw(c.FRAMES[0], cols * cw + GAP + dx * 2, ci * rh + GAP * Z / 2 + dy * 2, 2);
});
writeFileSync(new URL('./preview.png', import.meta.url), png(IW, IH, px));

// animated HTML: each frame as a data-URL PNG, cycled by its own timings
const frameUrl = (c, f) => {
  const b = Buffer.alloc(W * H * 4), dx = OXM - c.OX, dy = H - c.H;
  f.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') b.set([...hex(c.PAL[ch]), 255], ((y + dy) * W + x + dx) * 4); }));
  return 'data:image/png;base64,' + png(W, H, b).toString('base64');
};
const data = cands.map((c) => ({ name: c.NAME, ms: c.MS, frames: c.FRAMES.map((f) => frameUrl(c, f)) }));
writeFileSync(new URL('./preview.html', import.meta.url), `<!doctype html><meta charset=utf-8><title>Male idle candidates</title>
<style>body{background:#2a2f45;color:#dde;font:14px sans-serif;display:flex;gap:48px;padding:32px}
figure{margin:0;text-align:center}img{image-rendering:pixelated;display:block;margin:8px auto}
.big{width:${W * 8}px}.small{width:${W * 2}px}</style>
${data.map((d, i) => `<figure><figcaption>${d.name}</figcaption><img id=b${i} class=big><img id=s${i} class=small></figure>`).join('')}
<script>const D=${JSON.stringify(data)};
D.forEach((d,i)=>{let k=0;const go=()=>{for(const id of['b','s'])document.getElementById(id+i).src=d.frames[k];setTimeout(()=>{k=(k+1)%d.frames.length;go();},d.ms[k]);};go();});</script>`);
console.log('ok', cands.map((c) => c.NAME).join(', '));
