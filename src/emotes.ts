/* ============================================================
   EMOTES
   F1-F7 each show a face for a few seconds, and everyone in the room
   sees it on your ghost (sent as its own message, like a shot). It's
   drawn on the archer's own face (layered.ts). A hit makes you flinch
   for a moment.
   ============================================================ */

export const EMOTES = ['flinch', 'smile', 'unamused', 'cry', 'angry', 'surprised', 'ugh'] as const;
export type Emote = typeof EMOTES[number];

/** How long an emote stays up, ms. */
export const EMOTE_MS = 3000;
/** How long the flinch on a hit shows, ms: it plays on every hit, so it's brief. */
export const FLINCH_MS = 500;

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
