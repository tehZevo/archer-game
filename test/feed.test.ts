import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { arena, dummy, ground } from './helpers';
import {
  FEED_FADE_MS, FEED_LINES, FEED_LIFE_MS, feed, feedAlpha, feedLines, feedMsg } from '../src/feed';
import { killMob } from '../src/combat';
import { COIN_LIFE, drops, pickUp } from '../src/economy';
import { gearDrops, takeGear, type GearDrop } from '../src/gear';
import { lootColour } from '../src/inventory';
import { loadCheer } from '../src/cheer';
import { logMsg, player } from '../src/state';

/* The bottom-left feed: the game's one-line notes to you, drawn on the
   canvas in place of the old DOM log. Five lines tall, newest at the
   bottom, each one solid for 2s and gone at 3s. */

beforeEach(() => {
  arena();
  loadCheer(null);
  feed.length = 0; drops.length = 0; gearDrops.length = 0;
});
afterEach(() => { feed.length = 0; });

describe('the message feed', () => {
  it('stacks five lines newest-last, and a sixth pushes the oldest off at once', () => {
    for (let i = 1; i <= FEED_LINES; i++) feedMsg(`LINE ${i}`);
    expect(feed.map((l) => l.text)).toEqual(['LINE 1', 'LINE 2', 'LINE 3', 'LINE 4', 'LINE 5']);
    feedMsg('LINE 6');
    expect(feed.map((l) => l.text)).toEqual(['LINE 2', 'LINE 3', 'LINE 4', 'LINE 5', 'LINE 6']);
  });

  it('keeps a line solid for 2s, fades it over its last second, and drops it at 3s', () => {
    feedMsg('Reached Level 2');
    const line = feed.at(-1)!;
    expect(feedAlpha(line, line.at)).toBe(1);
    expect(feedAlpha(line, line.at + FEED_FADE_MS)).toBeCloseTo(1, 5);
    expect(feedAlpha(line, line.at + 2500)).toBeCloseTo(0.5, 1);
    expect(feedAlpha(line, line.at + FEED_LIFE_MS)).toBe(0);
    expect(feedLines(line.at + FEED_LIFE_MS + 1)).toHaveLength(0);
  });

  it('carries the game\'s notes without the old panel\'s markup', () => {
    logMsg('The way up is sealed. Defeat <b>Garden Snail</b> first.');
    expect(feed.at(-1)).toMatchObject({ text: 'The way up is sealed. Defeat Garden Snail first.' });
  });

  it('reports what a kill pays out, the gold you scoop up, and what you bag', () => {
    player.exp = 0; player.expNext = 1e9; // so the kill can't also level you up
    const mob = dummy(120);
    killMob(mob);
    expect(feed.at(-1)!.text).toBe(`+${mob.exp} EXP`);

    drops.push({ x: player.x, y: ground().y, vy: 0, v: 7, t: COIN_LIFE, landed: true });
    expect(pickUp()).toBe(7);
    expect(feed.at(-1)!.text).toBe('+7 Gold');

    // loot names itself, wears the colour it had on the floor, and shows its count
    const pile: GearDrop = {
      item: { what: 'trophy', trophy: 'Blue Shell', count: 3 },
      x: player.x, y: ground().y - 4, vy: 0, landed: true, t: COIN_LIFE,
    };
    takeGear(pile);
    expect(feed.at(-1)!.text).toBe('Blue Shell x3');
    expect(feed.at(-1)!.icon).toBe(lootColour(pile.item));
  });
});
