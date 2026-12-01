import { gridCanvas, hexRgb, newGrid } from './grid';
import { HAIR_COLS, lookKey, OUTFITS, SKINS, type Look } from './look';
import { CIRCLET, HATS } from './hatart';
import { art } from './artsheets';

/* ============================================================
   LAYERED PLAYER SPRITE (#390, behind the dev toggle for now)
   The new 20x28 archer, drawn as layers stacked back to front:
   back arm, body, head, face, hair, hat, front arm. Each layer is
   hand-drawn per frame as letter rows (facing right), recoloured per
   look like the old sheets. The head, face and hair are drawn once
   and placed at each frame's head offset, so faces and hair styles
   work in every pose. Each frame also gives its two hand points, for
   the weapons to come.
   Only the male idle exists so far: every other pose (and the female
   body) shows it until it's drawn. The art comes from
   specs/rendering/player-sketches (big.mjs).
   ============================================================ */

export const LAYER_W = 20, LAYER_H = 28;

/** A piece of one layer: letter rows ('.' is clear) with their top-left. */
interface Cel { x: number; y: number; rows: string[] }

/** One frame of a pose. The body and arms are in frame pixels; `head` moves
 *  the head, face and hair (drawn in head pixels: the idle's head sits at 0,0). */
interface LayerFrame {
  back: Cel; body: Cel; front: Cel;
  head: [number, number];
  /** the back and front hands, in frame pixels */
  hands: [[number, number], [number, number]];
  face: keyof typeof FACES;
}

/** Rows written run-length style: '3. o 2h' is three clear cells, an outline, two hair. */
const rle = (s: string): string =>
  s.split(' ').map((t) => { const m = /^(\d+)(.)$/.exec(t); return m ? m[2].repeat(Number(m[1])) : t; }).join('');
const cel = (x: number, y: number, rows: string[]): Cel => ({ x, y, rows: rows.map(rle) });

/* ---------------- palette ----------------
   Fixed letters keep their colour; the rest follow the look (layerPalette). */
const FIXED: Record<string, string> = {
  o: '#1b2235', // outline
  e: '#000000', b: '#24497e', E: '#3f8fd8', w: '#ffffff', // pupil, the iris's dark top, iris, glint
  m: '#6a3a2a', // mouth
  v: '#e0d2aa', V: '#bba882', X: '#6e6048', // shirt, shadow, outline
  p: '#6a5040', P: '#4e3a2e', Y: '#2e2219', // trousers and bracers, shadow, outline
  f: '#3e3028', F: '#1c1410', // boots, outline
  n: '#3a2a20', y: '#d4ac52', // belt, buckle
};

/** A colour mixed part way (0-1) toward another. */
function mix(a: string, b: string, k: number): string {
  const [r1, g1, b1] = hexRgb(a), [r2, g2, b2] = hexRgb(b);
  const ch = (x: number, y: number): string => Math.round(x + (y - x) * k).toString(16).padStart(2, '0');
  return `#${ch(r1, r2)}${ch(g1, g2)}${ch(b1, b2)}`;
}

/** A look's colours. Hair: h, shadow H, highlight i. Skin: s, shadow S, the
 *  arms' outline D. The outfit's tunic colours the mantle (c, C, outline Q)
 *  and its cape colours the scarf (r, R, outline Z). */
export function layerPalette(l: Look): Record<string, string> {
  const [h, H] = HAIR_COLS[l.hair], [s, S, D] = SKINS[l.skin], [t, T, c, C] = OUTFITS[l.outfit];
  return {
    ...FIXED, h, H, i: mix(h, '#ffffff', 0.35), s, S, D,
    c: t, C: T, Q: mix(T, '#000000', 0.45), r: c, R: C, Z: mix(C, '#000000', 0.45),
  };
}

/* ---------------- head (head pixels) ---------------- */

/** The bare head: skin, the ear and outline, round at the back, the chin tapering in. */
const HEAD = cel(1, 1, [
  '5. 6o 5.',
  '3. 2o 6s 2o 3.',
  '2. o 10s o 2.',
  '. o 12s o .',
  'o 14s o',
  'o 14s o',
  'o 14s o',
  'o 14s o',
  'o s S 12s o',
  'o S s S 11s o', // ear
  'o s S 12s o',
  '. o S 12s o .',
  '2. o S 10s o .',
  '3. o 2S 6s S o 2.', // chin
]);

/** Faces, over the head: brows; eyes (pupil and glint, the iris's dark top
 *  and the pupil, the iris and its corner); a row of skin; a small mouth. */
const FACES = {
  neutral: cel(7, 8, ['3H 2. 2H', '. e w 2. e w', '. b e 2. b e', '. E o 2. E o', '7.', '3. 2m 2.']),
  blink: cel(7, 8, ['3H 2. 2H', '7.', '. 2o 2. 2o', '7.', '7.', '3. 2m 2.']),
};

/** Hair, over the head. One style so far (#689 adds the rest). */
const HAIR = cel(2, 2, [
  '4. 6h 4.',
  '2. 2h 3i 5h 2.',
  '. 2h 2i 8h .',
  'h H 12h',
  'h H 6h 5. h',
  'h H 3h 9.', // fringe
  'h H h 11.',
  'h 13.',
  '14.',
  'h 13.',
]);

/** Where a hat's circlet point sits on the head, in head pixels. */
const HEAD_CIRCLET = { x: 7, y: 3 };

/* ---------------- male idle (frame pixels) ----------------
   The body is turned a little toward his front (our right): the arm on
   our left is in front of the body, the other tucked behind it. Every
   0.6s the body turns a pixel (center, right, center, left): the head
   and the torso's outline stay while the front of the torso (scarf knot
   and drape, mantle opening, buckle) and the front arm slide, and the
   back arm swings the other way. The scarf tail stirs on two frames;
   one blinks. */

/** The body from the scarf down, without the arms, turned left, centred or
 *  right; the "Stir" ones curl the scarf tail back on a breath of wind. */
const BODY = {
  left: cel(1, 15, ['2. Z 2R 8r R Z .', '. Z R c Z 5r 2R Z 2c Q', 'Z R Q 3c C 2v r R C 3c Q', 'Z r 3. X 3v R Z v X 3.', '. Z 3. Y 2n y 3n Y 3.',
    '5. X 6V X 3.', '5. X 6V X 3.', '5. 8X 3.', '4. Y 3p Y 3p Y 3.', '4. Y p P p Y p P p Y 3.', '4. F 3f F 3f F 3.', '4. F 4f F 4f F .', '4. 5F . 5F .']),
  mid: cel(1, 15, ['2. Z 2R 8r R Z .', '. Z R c Z 6r 2R Z c Q', 'Z R Q 4c C 2v r R C 2c Q', 'Z r 3. X 4v R Z X 3.', '. Z 3. Y 3n y 2n Y 3.',
    '5. X 6V X 3.', '5. X 6V X 3.', '5. 8X 3.', '4. Y 3p Y 3p Y 3.', '4. Y p P p Y p P p Y 3.', '4. F 3f F 3f F 3.', '4. F 4f F 4f F .', '4. 5F . 5F .']),
  right: cel(1, 15, ['2. Z 2R 8r R Z .', '. Z R c Z 7r 2R Z Q', 'Z R Q 5c C 2v r R C c Q', 'Z r 3. X 5v R X 3.', '. Z 3. Y 4n y n Y 3.',
    '5. X 6V X 3.', '5. X 6V X 3.', '5. 8X 3.', '4. Y 3p Y 3p Y 3.', '4. Y p P p Y p P p Y 3.', '4. F 3f F 3f F 3.', '4. F 4f F 4f F .', '4. 5F . 5F .']),
  midStir: cel(0, 15, ['3. Z 2R 8r R Z .', '2. Z R c Z 6r 2R Z c Q', '. Z R Q 4c C 2v r R C 2c Q', 'Z R 4. X 4v R Z X 3.', 'Z 5. Y 3n y 2n Y 3.',
    '6. X 6V X 3.', '6. X 6V X 3.', '6. 8X 3.', '5. Y 3p Y 3p Y 3.', '5. Y p P p Y p P p Y 3.', '5. F 3f F 3f F 3.', '5. F 4f F 4f F .', '5. 5F . 5F .']),
  rightStir: cel(0, 15, ['3. Z 2R 8r R Z .', '2. Z R c Z 7r 2R Z Q', '. Z R Q 5c C 2v r R C c Q', 'Z R 4. X 5v R X 3.', 'Z 5. Y 4n y n Y 3.',
    '6. X 6V X 3.', '6. X 6V X 3.', '6. 8X 3.', '5. Y 3p Y 3p Y 3.', '5. Y p P p Y p P p Y 3.', '5. F 3f F 3f F 3.', '5. F 4f F 4f F .', '5. 5F . 5F .']),
};

/** The arms: bracer, forearm, round hand. They swing as the body turns: the
 *  front one (its hand outlined both sides) with it, the back one, tucked
 *  behind the body, the other way. */
const backArm = (turn: number): Cel => cel(13 - turn, 18, ['p 2.', 's p D', '2s D', '2S D', '2D .']);
const frontArm = (turn: number): Cel => cel(4 + turn, 18, ['D p 2.', 'D s p .', 'D 2s D', 'D 2S D', '. 2D .']);
const ARMS: Record<-1 | 0 | 1, { back: Cel; front: Cel }> = {
  [-1]: { back: backArm(-1), front: frontArm(-1) },
  0: { back: backArm(0), front: frontArm(0) },
  1: { back: backArm(1), front: frontArm(1) },
};

const idleFrame = (body: Cel, turn: -1 | 0 | 1, face: LayerFrame['face'] = 'neutral'): LayerFrame => ({
  body, ...ARMS[turn], head: [0, 0], face, hands: [[14 - turn, 21], [5 + turn, 21]],
});

/** The male idle, starting centred so a still archer (frame 0) stands square. */
export const IDLE: LayerFrame[] = [
  idleFrame(BODY.mid, 0), idleFrame(BODY.rightStir, 1), idleFrame(BODY.midStir, 0), idleFrame(BODY.left, -1),
  idleFrame(BODY.mid, 0), idleFrame(BODY.right, 1), idleFrame(BODY.mid, 0, 'blink'), idleFrame(BODY.left, -1),
];
export const IDLE_FRAME_S = 0.6;

/** The idle frame at cycle time t (s). */
export const idleIndex = (t: number): number => Math.floor(t / IDLE_FRAME_S) % IDLE.length;

/** Each layer of a frame, back to front, with its top-left in frame pixels
 *  (the hat goes in between, see drawLayered). */
export function frameCels(f: LayerFrame): { under: [Cel, number, number][]; over: [Cel, number, number][] } {
  const [hx, hy] = f.head;
  return {
    under: [[f.back, 0, 0], [f.body, 0, 0], [HEAD, hx, hy], [FACES[f.face], hx, hy], [HAIR, hx, hy]],
    over: [[f.front, 0, 0]],
  };
}

/** A frame's letters, as one 20x28 grid of rows (no hat): what the layers stack up to. */
export function stackRows(f: LayerFrame): string[] {
  const out = Array.from({ length: LAYER_H }, () => Array<string>(LAYER_W).fill('.'));
  const { under, over } = frameCels(f);
  for (const [c, dx, dy] of [...under, ...over]) {
    c.rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== '.') out[c.y + dy + y][c.x + dx + x] = ch; }));
  }
  return out.map((r) => r.join(''));
}

/* ---------------- drawing ---------------- */

/** Each cel in each look's colours, made once. */
const celCanvases = new WeakMap<Cel, Map<string, HTMLCanvasElement>>();
function celCanvas(c: Cel, look: Look): HTMLCanvasElement {
  let byLook = celCanvases.get(c);
  if (!byLook) celCanvases.set(c, (byLook = new Map()));
  const k = lookKey(look);
  let cv = byLook.get(k);
  if (!cv) {
    const pal = layerPalette(look), g = newGrid(c.rows[0].length, c.rows.length);
    c.rows.forEach((r, y) => [...r].forEach((ch, x) => {
      if (ch === '.') return;
      const i = (y * g.w + x) * 4;
      [g.px[i], g.px[i + 1], g.px[i + 2]] = hexRgb(pal[ch]); g.px[i + 3] = 255;
    }));
    byLook.set(k, (cv = gridCanvas(g)));
  }
  return cv;
}

/** Room around the frame on the stacking canvas, for a hat above the head
 *  (the tallest, the wizard hat, rises 8px over the circlet). */
export const LAYER_PAD = 8;
const PAD = LAYER_PAD;
let stackCv: HTMLCanvasElement | null = null;

/** The idle frame at cycle time t stacked into one image, hat and all (on a
 *  canvas reused every call, so draw it before stacking another). Stacking
 *  first lets a tint or fade wash the whole archer as one. `left` and `top`
 *  place the image from the archer's feet, facing right. */
export function drawLayered(look: Look, t: number): { img: HTMLCanvasElement; left: number; top: number } {
  if (!stackCv) { stackCv = document.createElement('canvas'); stackCv.width = LAYER_W + PAD * 2; stackCv.height = LAYER_H + PAD; }
  const x = stackCv.getContext('2d') as CanvasRenderingContext2D;
  x.clearRect(0, 0, stackCv.width, stackCv.height);
  const f = IDLE[idleIndex(t)], { under, over } = frameCels(f);
  const put = ([c, dx, dy]: [Cel, number, number]): void => x.drawImage(celCanvas(c, look), PAD + c.x + dx, PAD + c.y + dy);
  under.forEach(put);
  if (look.hat) {
    const h = HATS[look.hat - 1];
    x.drawImage(art(`hat/${look.hat}`), PAD + f.head[0] + HEAD_CIRCLET.x - CIRCLET.x + h.left, PAD + f.head[1] + HEAD_CIRCLET.y - CIRCLET.y + h.top);
  }
  over.forEach(put);
  return { img: stackCv, left: -LAYER_W / 2 - PAD, top: -LAYER_H - PAD };
}
