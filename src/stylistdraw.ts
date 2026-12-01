import { ctx } from './canvas';
import { text } from './font';
import { archerFrameIndex, archerFrames, ARCHER_H, ARCHER_W } from './archer';
import { hatOn } from './hatdraw';
import { dev } from './dev';
import { drawLayered } from './layered';
import { BODY_NAMES, HAIR_COLS, HAT_NAMES, OUTFITS, SKINS, STYLE_NAMES, type Look } from './look';
import { isBasic } from './townlooks';
import { rowKey, shownLook, ST_H, ST_ROW, ST_ROWS_W, ST_TOP, ST_W, styleCost, stylist, stylistBox, stylistRows } from './stylist';

const GOLD = '#ffd166', HI = '#eaf2ff', DIM = '#8ea3c2';

/** What a look row shows: the style's name, or a swatch of the colour. */
function value(l: Look, k: keyof Look): { label: string; col?: string } {
  if (k === 'body') return { label: BODY_NAMES[l.body] };
  if (k === 'style') return { label: STYLE_NAMES[l.style] };
  if (k === 'hat') return { label: HAT_NAMES[l.hat].split(' ')[0] }; // STRAW HAT -> STRAW: the row is narrow
  const col = k === 'hair' ? HAIR_COLS[l.hair][0] : k === 'skin' ? SKINS[l.skin][0] : OUTFITS[l.outfit][0];
  return { label: `${l[k] + 1}`, col };
}

/** The stylist's window (screen space, over a dimmed view): the rows on the
 *  left, your archer, big, on the right. */
export function drawStylist(w: number, h: number): void {
  const l = shownLook(), b = stylistBox(w, h);
  ctx.fillStyle = '#050a14c8'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#101a2e'; ctx.fillRect(b.x, b.y, ST_W, ST_H);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 1; ctx.strokeRect(b.x + 0.5, b.y + 0.5, ST_W - 1, ST_H - 1);
  text(ctx, stylist.town ? 'STYLIST' : 'NEW ARCHER', b.x + ST_ROWS_W / 2, b.y + 6, 1, GOLD, 'center');
  // a town's own extra just unlocked: say so under the title
  // (or why DONE didn't go through)
  if (stylist.note) text(ctx, stylist.note, b.x + ST_ROWS_W / 2, b.y + 14, 1, '#ff6b6b', 'center');
  else if (stylist.fresh) text(ctx, 'NEW LOOKS HERE', b.x + ST_ROWS_W / 2, b.y + 14, 1, '#6ee86e', 'center');
  stylistRows().forEach((row, i) => {
    const y = b.y + ST_TOP + i * ST_ROW, sel = stylist.sel === i, k = rowKey(i);
    // in town, keeping a changed look costs the fee (and a new hat's price)
    const name = !k && styleCost() ? `DONE  ${styleCost()} G` : row;
    if (sel) { ctx.strokeStyle = GOLD; ctx.strokeRect(b.x + 4.5, y - 3.5, ST_ROWS_W - 8, 13); }
    if (!k) { text(ctx, name, b.x + ST_ROWS_W / 2, y, 1, sel ? GOLD : HI, 'center'); return; }
    text(ctx, name, b.x + 9, y, 1, DIM, 'left');
    const v = value(l, k), R = b.x + ST_ROWS_W - 9;
    text(ctx, '<', R - 44, y, 1, sel ? GOLD : DIM, 'left');
    text(ctx, '>', R, y, 1, sel ? GOLD : DIM, 'right');
    if (v.col) { ctx.fillStyle = '#000'; ctx.fillRect(R - 28, y - 1, 16, 9); ctx.fillStyle = v.col; ctx.fillRect(R - 27, y, 14, 7); }
    else text(ctx, v.label, R - 20, y, 1, HI, 'center');
    if (k !== 'body' && !isBasic(k, l[k])) text(ctx, '*', R - 50, y, 1, GOLD, 'left'); // a town stylist's extra
  });
  drawPreview(l, b.x + ST_ROWS_W + (ST_W - ST_ROWS_W) / 2, Math.round(b.y + (ST_H - ARCHER_H * 3) / 2) + 6 + ARCHER_H * 3);
  text(ctx, stylist.town ? 'ARROWS TRY  ESC LEAVE' : 'ARROWS CHANGE  ESC DONE', b.x + ST_W / 2, b.y + ST_H - 11, 1, DIM, 'center');
}

/** The preview: the idle, three times the size, in the hat, standing on `feet`
 *  centred on `cx`. */
function drawPreview(l: Look, cx: number, feet: number): void {
  const k = 3, t = performance.now() / 1000;
  ctx.imageSmoothingEnabled = false;
  if (dev.newSprite) {
    const { img, left, top } = drawLayered(l, t);
    ctx.drawImage(img, Math.round(cx + left * k), feet + top * k, img.width * k, img.height * k);
    return;
  }
  const frames = archerFrames(l).idle, i = archerFrameIndex('idle', frames.length, t);
  const px = Math.round(cx - ARCHER_W * k / 2), py = feet - ARCHER_H * k;
  ctx.drawImage(frames[i], px, py, ARCHER_W * k, ARCHER_H * k);
  const hat = hatOn(l, 'idle', i);
  if (hat) ctx.drawImage(hat.img, px + hat.x * k, py + hat.y * k, hat.img.width * k, hat.img.height * k);
}
