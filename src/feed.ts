import { clamp } from './util';

/* ============================================================
   MESSAGE FEED
   The game's one-line notes to you: what you just bagged, the EXP a
   kill paid out, the gold you scooped up, the boss calling for help.
   They stack in the bottom-left corner, newest at the bottom, five at
   a time. A line is solid for 2s, fades over its last second and is
   gone at 3s; a new line pushes the rest up and the oldest off.
   (This is what the messages get drawn on, in place of the DOM panel.)
   ============================================================ */

/** Lines on screen at once. */
export const FEED_LINES = 5;
/** A line starts fading here... */
export const FEED_FADE_MS = 2000;
/** ...and is gone here. */
export const FEED_LIFE_MS = 3000;
/** Plain notes are written in the HUD's text colour. */
export const FEED_COL = '#dbe6f5';
/** What you earn (gold, EXP) wears the HUD's gold. */
export const FEED_GAIN = '#ffd166';
/** ...and what you pick up wears a blue that reads against the dark. */
export const FEED_ITEM = '#8ec5ff';

/** One line: what it says and the colour it's written in, plus when it arrived. */
export interface FeedLine { text: string; col: string; at: number }

export const feed: FeedLine[] = [];

/** Put a line at the bottom of the feed, pushing the oldest off. */
export function feedMsg(text: string, opts: { col?: string } = {}): void {
  feed.push({ text, col: opts.col ?? FEED_COL, at: performance.now() });
  while (feed.length > FEED_LINES) feed.shift();
}

/** How opaque a line is right now: solid, then fading out over its last second. */
export const feedAlpha = (l: FeedLine, now = performance.now()): number =>
  clamp(1 - (now - l.at - FEED_FADE_MS) / (FEED_LIFE_MS - FEED_FADE_MS), 0, 1);

/** The lines on screen, oldest first. Fully faded ones go as they're read. */
export function feedLines(now = performance.now()): FeedLine[] {
  while (feed.length && feedAlpha(feed[0], now) <= 0) feed.shift();
  return feed;
}
