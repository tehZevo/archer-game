import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { arena, dummy, linksOpen, release, step, stockFervor, tap } from './helpers';
import { bubbleUp, fervorMult } from '../src/combat';
import { useTime } from '../src/castrules';
import { P, SKILLS } from '../src/config';
import { PLAYER_DEATH_T } from '../src/deaths';
import { setKey } from '../src/input';
import { linkable, linkHeld } from '../src/links';
import { CASTS } from '../src/skillcasts';
import { player } from '../src/state';
import type { SkillKey } from '../src/types';

// A link: a skill pressed while another's animation plays is kept (buffered)
// and fires the moment that animation ends, skipping its recovery.

/** Learn these skills on a fresh Lv.20 archer. */
function learn(...skills: SkillKey[]): void {
  arena(20);
  for (const k of skills) player.ranks[k] = true;
}

/** Step until a buffered press has fired (or 30 frames pass). */
function untilQueuedFires(): number {
  let frames = 0;
  while (player.casting.queued && frames < 30) {
    step(1);
    frames++;
  }
  return frames;
}

/** Jump and be in the air (8 frames up). */
function jump(frames = 8): void {
  tap('c');
  step(frames);
}

/** Rush Toss, then Skyward Assault off it, a few frames into its hover. */
function intoAssaultHover(): void {
  tap('q');
  linksOpen();
  tap('w');
  step(3);
}

afterEach(() => release());

describe('every active skill has a cast', () => {
  it('(no skill is missing one)', () => {
    const missing = (Object.keys(SKILLS) as SkillKey[]).filter((k) => !SKILLS[k].passive && !CASTS[k]);
    expect(missing).toEqual([]);
  });
});

describe('links read off the cast you are in, and nothing else', () => {
  beforeEach(() => { learn('r'); stockFervor(); });

  it('no cast, no links', () => {
    expect(player.linkFrom).toBe(null);
    expect(linkable('air-q')).toBe(false);
  });

  it('a cast is what links read off', () => {
    tap('r');
    expect(player.linkFrom).toBe('r');
    expect(linkable('air-q')).toBe(true);
  });

  it('once the cast ends, a press is a normal cast', () => {
    tap('r');
    step(40); // the storm and its recovery are over
    expect(player.linkFrom).toBe(null);
  });

  it('a respawn starts with no links', () => {
    tap('r');
    player.hp = 0;
    step(1 + Math.ceil(PLAYER_DEATH_T / P.STEP));
    tap('z'); // revive
    expect(player.linkFrom).toBe(null);
  });
});

describe('buffering', () => {
  it('a buffered skill fires the way you hold when it fires, not when you pressed it', () => {
    learn('ground-q');
    dummy(150);
    setKey('left', true);
    tap('q');
    step(1); // the first rush slides left...
    setKey('left', false);
    setKey('right', true);
    tap('q'); // ...and the next is buffered while Right is held
    step(10); // the first rush ends and the buffered one fires
    expect(player.face).toBe(1);
    expect(player.vx).toBeGreaterThan(0);
  });
});

describe('Electric Blitz', () => {
  beforeEach(() => {
    learn('ground-q', 'eb', 'air-q');
    player.blitz.charges = P.BLITZ_MAX;
    dummy(150);
  });

  it('a second blitz pressed during the first (with a charge banked) fires as soon as it clears', () => {
    tap('q');
    expect(linkable('eb')).toBe(true);
    tap('q'); // pressed mid-animation: buffered, not dropped
    expect(player.casting.queued).toBe('ground-q');
    untilQueuedFires(); // fires as the first blitz's use time ends
    expect(player.blitz.charges).toBe(P.BLITZ_MAX - 2);
    expect(player.cast).toBe('rush');
    expect(player.linkFrom).toBe('eb'); // links now read off the chained blitz
    expect(player.castT).toBeGreaterThan(0.3);
  });

  it('Talon Dive links into it once the landing rush\'s use time ends', () => {
    jump();
    tap('q');
    step(10); // the windup and the plunge, as the landing rush starts
    expect(linkable('eb')).toBe(true);
    expect(linkHeld('eb')).toBe(true);
    linksOpen();
    expect(linkHeld('eb')).toBe(false);
    const charges = player.blitz.charges;
    tap('q');
    step(1);
    expect(player.blitz.charges).toBe(charges - 1);
    expect(player.cast).toBe('rush');
  });
});

describe('Talon Dive into Crystal Tide', () => {
  it('E pressed mid-dive queues Crystal Tide, which fires once the dive lands', () => {
    learn('ground-q', 'air-q', 'ground-e', 'air-e');
    jump();
    tap('q');
    step(4); // still in the air, coiling or plunging
    expect(player.onGround).toBe(false);
    tap('e');
    expect(player.casting.queued).toBe('ground-e');
    untilQueuedFires();
    expect(player.onGround).toBe(true);
    expect(player.casting.key).toBe('ground-e');
    expect(player.linkFrom).toBe('ground-e');
  });
});

describe('a chained Q carries instead of tossing', () => {
  /** Rush Toss into a buffered Electric Blitz, with the enemy just ahead. */
  function rushIntoBlitz(): ReturnType<typeof dummy> {
    learn('ground-q', 'eb');
    player.blitz.charges = P.BLITZ_MAX;
    const m = dummy(130);
    tap('q');
    tap('q'); // buffered: the blitz chains off the rush
    return m;
  }

  it('the first rush does not toss the enemy', () => {
    const m = rushIntoBlitz();
    untilQueuedFires();
    expect(m.airTime).toBe(0);
  });

  it('the chained rush carries the enemy on', () => {
    const m = rushIntoBlitz();
    untilQueuedFires();
    const carried = player.rush.carry.map((c) => c.m);
    expect(carried).toContain(m);
  });

  it('the chained rush hits the carried enemy', () => {
    const m = rushIntoBlitz();
    step(5); // the first rush is mid-slide, its scoop already landed
    const hp = m.hp;
    untilQueuedFires();
    expect(m.hp).toBeLessThan(hp);
  });

  it('when the chain ends with nothing, the last rush tosses', () => {
    const m = rushIntoBlitz();
    untilQueuedFires();
    linksOpen();
    step(1);
    expect(m.airTime).toBeGreaterThan(0);
  });

  it('ending the chain into Skyward Assault tosses first', () => {
    learn('ground-q', 'ground-w', 'ab');
    const m = dummy(130);
    tap('q');
    tap('w'); // buffered: the Assault links off the rush
    untilQueuedFires();
    expect(m.airTime).toBeGreaterThan(0);
  });
});

describe('aerial links', () => {
  it('Ember Rain links into Cyclone Sweep: W pressed mid-volley fires as the volley ends', () => {
    learn('d', 'ground-e', 'air-e', 'air-w');
    dummy(100);
    jump(4);
    tap('e');
    expect(linkable('air-w')).toBe(true);
    expect(player.casting.useT).toBeGreaterThan(0);
    tap('w');
    expect(player.casting.queued).toBe('ground-w');
    const frames = untilQueuedFires();
    expect(player.cast).toBe('shoot');
    expect(Math.abs(frames * P.STEP - useTime('air-e'))).toBeLessThan(0.07);
  });

  it('a whiffed Ember Rain still links (linking needs no hit)', () => {
    learn('ground-e', 'air-e');
    jump();
    tap('e');
    expect(linkable('air-w')).toBe(true);
  });

  it('Cyclone Sweep links into Glide', () => {
    learn('d', 'ground-w', 'air-w');
    dummy(150);
    jump();
    tap('w');
    step(13);
    expect(linkable('d')).toBe(true);
    tap('d');
    untilQueuedFires();
    expect(player.cast).toBe('jump');
    expect(player.casting.useT).toBeGreaterThan(0);
  });

  it('Cyclone Sweep links into Ember Rain', () => {
    learn('ground-w', 'air-w', 'ground-e', 'air-e');
    dummy(100);
    jump();
    tap('w');
    step(13);
    expect(linkable('air-e')).toBe(true);
    tap('e');
    untilQueuedFires();
    expect(player.cast).toBe('barrage');
    expect(player.linkFrom).toBe('air-e');
  });

  it('a plain jump\'s Cyclone Sweep (no link) fires as usual', () => {
    learn('ground-w', 'air-w');
    jump(10);
    expect(player.cast).toBe(null);
    expect(player.linkFrom).toBe(null);
    tap('w');
    step(2);
    expect(player.cast).toBe('shoot');
  });
});

describe('Skyward Assault', () => {
  it('with it learned, W in the air is still Cyclone Sweep, which hits below and doesn\'t hover', () => {
    learn('ground-q', 'ground-w', 'ab', 'air-w');
    const m = dummy(140);
    jump();
    tap('w');
    expect(player.cast).toBe('shoot');
    expect(player.skillPose).toBe('spin');
    expect(player.cd['ground-w.air']).toBeGreaterThan(0);
    expect(player.hang.t).toBe(0);
    expect(m.hp).toBeLessThan(1e6);
    step(40);
    expect(player.onGround).toBe(true);
  });

  describe('off its hover', () => {
    it('Glide links off it, firing as the hover ends', () => {
      learn('ground-q', 'ground-w', 'ab', 'd');
      dummy(130);
      intoAssaultHover();
      expect(player.hang.t).toBeGreaterThan(0);
      expect(player.onGround).toBe(false);
      tap('d');
      expect(linkable('d')).toBe(true);
      expect(player.linkFrom).toBe('ab');
      const hoverFrames = untilQueuedFires();
      expect(hoverFrames).toBeGreaterThanOrEqual(0);
      expect(player.cast).toBe('jump');
      expect(player.casting.useT).toBeGreaterThan(0);
    });

    it('Bolt Flurry linked off it brings you back down, like Double Shot', () => {
      learn('ground-q', 'ground-w', 'ab', 's');
      dummy(130);
      intoAssaultHover();
      tap('z');
      const hoverY = player.y;
      while (player.hang.t > 0) step(1);
      step(1);
      expect(player.linkFrom).toBe('s');
      step(40);
      expect(player.onGround).toBe(true);
      expect(player.y).toBeGreaterThan(hoverY);
    });

    it('Ember Rain waits out the whole hover, then fires', () => {
      learn('ground-q', 'ground-w', 'ab', 'air-e');
      dummy(130);
      intoAssaultHover();
      tap('e');
      expect(player.hang.t).toBeGreaterThan(0);
      expect(player.casting.queued).not.toBe(null);
      let hoverFrames = 0;
      while (player.hang.t > 0 && hoverFrames < 60) {
        step(1);
        hoverFrames++;
      }
      step(1);
      expect(hoverFrames * P.STEP).toBeLessThan(useTime('ab'));
      expect(player.cast).toBe('barrage');
      expect(player.linkFrom).toBe('air-e');
    });

    it('Talon Dive waits out the whole hover, then fires', () => {
      learn('ground-q', 'ground-w', 'ab', 'air-q');
      dummy(130);
      intoAssaultHover();
      expect(linkable('air-q')).toBe(true);
      expect(linkHeld('air-q')).toBe(true);
      tap('q');
      expect(player.casting.queued).not.toBe(null);
      let hoverFrames = 0;
      while (player.hang.t > 0 && hoverFrames < 60) {
        step(1);
        hoverFrames++;
      }
      step(1);
      expect(hoverFrames * P.STEP).toBeLessThan(useTime('ab'));
      expect(player.cast).toBe('dive');
      expect(player.linkFrom).toBe('air-q');
    });

    it('Cyclone Sweep fires out of the hover with no extra lag, ending it and stacking Fervor', () => {
      learn('ground-q', 'ground-w', 'ab', 'air-w', 'ir');
      const m = dummy(130);
      tap('q');
      step(14);
      tap('w');
      step(4); // mid-leap: the hover is live
      expect(player.hang.t).toBeGreaterThan(0);
      expect(player.cast).toBe('barrage');
      expect(linkable('air-w')).toBe(true);
      expect(linkHeld('air-w')).toBe(true);
      const fervor = player.fervor;
      tap('w');
      expect(player.casting.queued).not.toBe(null);
      let hoverFrames = 0;
      while (player.hang.t > 0 && hoverFrames < 60) {
        step(1);
        hoverFrames++;
      }
      step(12); // the sweep's four hits stagger out
      expect(player.cast).toBe('shoot');
      expect(player.linkFrom).toBe('air-w');
      expect(m.hp).toBeLessThan(1e6);
      expect(player.hang.t).toBeLessThanOrEqual(0);
      expect(player.fervor).toBe(fervor + 1);
    });

    it('a W pressed during the assault\'s own leap is buffered, and fires once the hover ends', () => {
      learn('ground-q', 'ground-w', 'ab', 'air-w');
      dummy(130);
      tap('q');
      linksOpen();
      tap('w');
      expect(player.cast).toBe('barrage');
      expect(player.castT).toBeGreaterThan(0);
      tap('w');
      expect(player.casting.queued).not.toBe(null);
      let hoverFrames = 0;
      while (player.hang.t > 0 && hoverFrames < 60) {
        step(1);
        hoverFrames++;
      }
      step(1);
      expect(player.cast).toBe('shoot');
      expect(player.casting.queued).toBe(null);
    });
  });
});

describe('Trefoil Tempest', () => {
  it('links into Talon Dive, which fires out of the storm as it ends', () => {
    learn('r', 'ground-q', 'air-q');
    stockFervor();
    jump(7); // airborne, where Q is the Talon Dive
    tap('r');
    expect(linkable('air-q')).toBe(true);
    expect(player.cast).toBe('shoot');
    const mp = player.mp;
    tap('q');
    untilQueuedFires();
    expect(player.cast).toBe('dive');
    expect(player.mp).toBeLessThan(mp);
  });

  it('links into the Q slot only, not the whole aerial kit', () => {
    learn('r');
    stockFervor();
    tap('r');
    expect(linkable('air-q')).toBe(true);
    expect(linkable('ground-w')).toBe(false);
  });

  it('a Rising Arrows after it isn\'t a link (the storm is no launcher), so it builds no Fervor', () => {
    learn('r', 'ir');
    stockFervor();
    tap('r');
    tap('w');
    step(1);
    expect(player.cast).toBe('shoot');
    expect(player.fervor).toBe(0);
  });
});

describe('more links', () => {
  it('a Trefoil Tempest linked off the Assault hover spends 10 Fervor, and the link adds one back', () => {
    learn('ground-q', 'ab', 'r', 'ir');
    dummy(130);
    intoAssaultHover();
    stockFervor();
    tap('r');
    untilQueuedFires(); // fires as the hover ends
    expect(player.cast).toBe('shoot');
    expect(player.fervor).toBe(1);
  });
});

describe('Fervor', () => {
  it('builds no stacks until the passive is learned', () => {
    learn('ground-q', 'ab');
    dummy(130);
    intoAssaultHover();
    expect(player.fervor).toBe(0);
  });

  it('a link adds one stack', () => {
    learn('ground-q', 'ab', 'ir');
    dummy(130);
    intoAssaultHover();
    step(20); // the Assault's strikes land
    expect(player.fervor).toBe(1);
  });

  it('a link that touches no enemy adds no stack', () => {
    learn('ground-q', 'ab', 'ir');
    intoAssaultHover();
    expect(player.cast).toBe('barrage'); // the Assault did fire as a link
    step(20); // the Assault's strikes have all landed (on nothing)
    expect(player.fervor).toBe(0);
  });

  it('stops at 30 stacks', () => {
    learn('ground-q', 'ab', 'ir');
    dummy(130);
    stockFervor(P.FERVOR_MAX);
    intoAssaultHover();
    expect(player.fervor).toBe(30);
  });

  it('each stack adds 5% damage', () => {
    learn('ir');
    stockFervor(10);
    expect(fervorMult()).toBeCloseTo(1.5, 9);
  });

  it('keeps every stack until 10s after the last link', () => {
    learn('ir');
    stockFervor(12);
    step(Math.floor(P.FERVOR_T / P.STEP) - 2);
    expect(player.fervor).toBe(12);
  });

  it('loses every stack 10s after the last link', () => {
    learn('ir');
    stockFervor(12);
    step(Math.ceil(P.FERVOR_T / P.STEP) + 1);
    expect(player.fervor).toBe(0);
  });

  it('Aqua Barrier is up above 10 stacks', () => {
    learn('ir', 'bu');
    stockFervor(11);
    expect(bubbleUp()).toBe(true);
  });

  it('Aqua Barrier is down at 10 stacks', () => {
    learn('ir', 'bu');
    stockFervor(10);
    expect(bubbleUp()).toBe(false);
  });

  it('a Glide pressed mid-sweep is buffered, and fires as the sweep ends', () => {
    learn('d', 'ground-w', 'air-w');
    const m = dummy(150);
    jump();
    tap('w');
    expect(player.cast).toBe('shoot');
    expect(m.hp).toBeLessThan(1e6); // the sweep hits on the cast
    expect(player.castT).toBeGreaterThan(useTime('air-w') - 0.4); // and poses for its whole animation
    tap('d');
    expect(player.casting.queued).toBe('d');
    const frames = untilQueuedFires();
    expect(Math.abs(frames * P.STEP - useTime('air-w'))).toBeLessThan(0.1);
    expect(player.cast).toBe('jump');
  });

  it('Glide links into Talon Dive, which fires as the Glide ends', () => {
    learn('ground-q', 'air-q');
    jump(4);
    tap('d');
    expect(player.linkFrom).toBe('d');
    expect(linkable('air-q')).toBe(true);
    tap('q');
    let fired = -1;
    for (let i = 0; i < 30 && fired < 0; i++) {
      step(1);
      if (player.cast === 'dive') fired = i;
    }
    expect(fired).toBeGreaterThanOrEqual(0);
    expect(fired).toBeLessThan(16);
    expect(player.linkFrom).toBe('air-q');
  });
});
