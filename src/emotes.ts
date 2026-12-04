/* ============================================================
   EMOTES
   F1-F7 each show a face for a few seconds, and everyone in the room
   sees it on your ghost (sent as its own message, like a shot). On the
   new layered sprite it's drawn on the archer's own face (layered.ts);
   on the old one, a 9x9 face in a small bubble beside the head
   (drawentities.ts), until the switch-over (#688). A hit makes you
   flinch for a moment.
   ============================================================ */

export const EMOTES = ['flinch', 'smile', 'unamused', 'cry', 'angry', 'surprised', 'ugh'] as const;
export type Emote = typeof EMOTES[number];

/** How long an emote stays up, ms. */
export const EMOTE_MS = 3000;
/** How long the flinch on a hit shows, ms: it plays on every hit, so it's brief. */
export const FLINCH_MS = 500;

/** Palette: '.' clear, o outline, y face, r cheek/anger, b tear/sweat, k eye/mouth. */
export const EMOTE_PAL: Record<string, string> = {
  o: '#1a2438', y: '#ffd166', r: '#ff6b6b', b: '#6ac8ff', k: '#1a2438',
};

const FACE = [
  '..ooooo..',
  '.oyyyyyo.',
  'oyyyyyyyo',
  'oyyyyyyyo',
  'oyyyyyyyo',
  'oyyyyyyyo',
  'oyyyyyyyo',
  '.oyyyyyo.',
  '..ooooo..',
];
/** A face with some cells changed: [col, row, char]. */
const face = (marks: [number, number, string][]): string[] => {
  const g = FACE.map((r) => r.split(''));
  for (const [x, y, c] of marks) g[y][x] = c;
  return g.map((r) => r.join(''));
};

/** The old sprite's bubble faces. */
export const EMOTE_ART: Record<Emote, string[]> = {
  flinch: face([[2, 2, 'k'], [3, 3, 'k'], [2, 4, 'k'], [6, 2, 'k'], [5, 3, 'k'], [6, 4, 'k'], [3, 6, 'k'], [4, 6, 'k'], [5, 6, 'k']]),
  smile: face([[3, 3, 'k'], [5, 3, 'k'], [2, 5, 'k'], [3, 6, 'k'], [4, 6, 'k'], [5, 6, 'k'], [6, 5, 'k'], [2, 4, 'r'], [6, 4, 'r']]),
  unamused: face([[2, 3, 'k'], [3, 3, 'k'], [5, 3, 'k'], [6, 3, 'k'], [3, 4, 'k'], [6, 4, 'k'], [5, 6, 'k'], [6, 6, 'k']]),
  cry: face([[3, 3, 'k'], [5, 3, 'k'], [3, 6, 'k'], [4, 5, 'k'], [5, 6, 'k'], [6, 4, 'b'], [6, 5, 'b']]),
  angry: face([[2, 2, 'k'], [3, 3, 'k'], [6, 2, 'k'], [5, 3, 'k'], [3, 4, 'k'], [5, 4, 'k'], [3, 6, 'k'], [4, 6, 'k'], [5, 6, 'k'], [6, 1, 'r'], [7, 2, 'r']]),
  surprised: face([[3, 2, 'k'], [3, 3, 'k'], [5, 2, 'k'], [5, 3, 'k'], [4, 5, 'k'], [3, 6, 'k'], [5, 6, 'k'], [4, 7, 'k']]),
  ugh: face([[2, 3, 'k'], [3, 3, 'k'], [5, 3, 'k'], [6, 3, 'k'], [2, 6, 'k'], [3, 6, 'k'], [4, 6, 'k'], [5, 6, 'k'], [6, 6, 'k']]),
};

/** Each player's current emote (SELF for you, peer ids for the others). */
export const emotes = new Map<string, { kind: Emote; at: number; ms: number }>();

/** Clean an emote index from the network (anything else is ignored). */
export const cleanEmote = (v: unknown): Emote | null =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) < EMOTES.length ? EMOTES[v as number] : null;

export function setEmote(id: string, kind: Emote, now: number, ms = EMOTE_MS): void { emotes.set(id, { kind, at: now, ms }); }

/** The emote showing over a player right now (null once it has run out). */
export function emoteFor(id: string, now: number): Emote | null {
  const e = emotes.get(id);
  if (!e) return null;
  if (now - e.at > e.ms) { emotes.delete(id); return null; }
  return e.kind;
}

/** Forget one player's emote (they left), or everyone's (we changed rooms). */
export function clearEmotes(id?: string): void { if (id === undefined) emotes.clear(); else emotes.delete(id); }
