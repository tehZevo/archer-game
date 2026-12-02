import { afterEach, describe, expect, it, vi } from 'vitest';
import { arena, climb, dummy, ground, linksOpen, release, SNAIL, step, stockFervor, tap } from './helpers';
import { FX_DUR, MOB_TYPES, P, SKILLS, WORLD } from '../src/config';
import { setKey } from '../src/input';
import { linkable, linkHeld } from '../src/links';
import { NUM_GAP, NUM_LINE } from '../src/combat';
import { atkSpeed, cdSlot, delayTime, tossTime, useTime } from '../src/castrules';
import { activeSkill, skillStats, shotCount } from '../src/progress';
import { localPose } from '../src/net';
import { cast } from '../src/skills';
import { game, gotoPlace, player, READY_FLASH, spawnMob, USE_FLASH } from '../src/state';
import { surfaceYAt } from '../src/surface';
import { stacksOf } from '../src/status';

/** Rush Toss: the slide that opens the W links. */
function rushToss(): void {
  tap('q');
}

describe('Rising Arrows', () => {
  it('volleys the enemy Rush Toss launched, mid-air', () => {
    arena(12);
    player.ranks['rising-arrows'] = true;
    const m = dummy(125);
    rushToss();
    linksOpen();
    step(6);
    expect(m.airTime).toBeGreaterThan(0); // still airborne from the toss
    const hp = m.hp;
    tap('w');
    step(20);
    expect(m.hp).toBeLessThan(hp);
  });

  it('only volleys airborne enemies, so one back on the ground is left alone', () => {
    arena(12);
    player.ranks['rising-arrows'] = true;
    const m = dummy(125);
    rushToss();
    linksOpen();
    step(30); // the tossed enemy comes down
    expect(m.airTime).toBe(0);
    const hp = m.hp;
    tap('w');
    step(20);
    expect(m.hp).toBe(hp);
  });

  it('reaches about 8 tiles up, no further', () => {
    arena(12);
    player.ranks['rising-arrows'] = true;
    const m = dummy(125);
    rushToss();
    linksOpen();
    step(6);
    // at the top of the launch arc the enemy's feet sit ~130px above the
    // ground; a mob lifted past that band is out of the volley
    m.y = ground().y - m.h - 150;
    const hp = m.hp;
    tap('w');
    step(20);
    expect(m.hp).toBe(hp);
  });
});

describe('Skyward Assault', () => {
  it('slashes up as she leaps, bangs on enemies in the air, then slashes back down', () => {
    arena(20);
    player.ranks['rising-arrows'] = true;
    player.ranks['skyward-assault'] = true;
    dummy(125);
    rushToss(); // so there's something in the air to hit
    linksOpen();
    step(4); // up the launch arc, where the Assault catches it
    game.fx = [];

    tap('w');
    const order: string[] = []; // each effect type, in the order it first appears
    let bangs = 0;
    for (let i = 0; i < 46; i++) {
      const bangsBefore = game.fx.filter((f) => f.type === 'assaultStrike').length;
      if (i > 0) step();
      for (const f of game.fx) if (!order.includes(f.type)) order.push(f.type);
      bangs += Math.max(0, game.fx.filter((f) => f.type === 'assaultStrike').length - bangsBefore);
    }

    expect(order).toContain('assaultRise');
    expect(bangs).toBeGreaterThanOrEqual(2);
    expect(order.indexOf('assaultDrop')).toBeGreaterThan(order.indexOf('assaultStrike'));
    expect(order).not.toContain('assaultBang'); // enemies get the smaller strike, not the full bang
  });

  it('bangs full size in the air ahead when a strike finds nobody', () => {
    arena(20);
    player.ranks['rising-arrows'] = true;
    player.ranks['skyward-assault'] = true;
    rushToss(); // no enemy anywhere this time
    step(12);
    game.fx = [];

    tap('w');
    const seen = new Set<string>();
    for (let i = 0; i < 46; i++) { step(); for (const f of game.fx) seen.add(f.type); }

    expect(seen.has('assaultBang')).toBe(true);
  });

  it('never plays the small strike when a strike finds nobody', () => {
    arena(20);
    player.ranks['rising-arrows'] = true;
    player.ranks['skyward-assault'] = true;
    rushToss();
    step(12);
    game.fx = [];

    tap('w');
    const seen = new Set<string>();
    for (let i = 0; i < 46; i++) { step(); for (const f of game.fx) seen.add(f.type); }

    expect(seen.has('assaultStrike')).toBe(false);
  });
});

describe('Double Shot', () => {
  it('draws the bow, then hits every enemy in range twice', () => {
    arena(SNAIL.lvl); // at the snails' level, so none of your arrows miss
    const far = dummy(190), near = dummy(130), mid = dummy(160);
    game.dmgNums.length = 0;
    tap('z');
    expect(near.hp).toBe(1e6); // nothing lands during the draw
    expect(mid.hp).toBe(1e6);

    step(Math.ceil((P.Z_WINDUP + 0.2) / P.STEP) + 4); // the draw, the flight, and the second hit's beat
    // one arrow per target, each carrying its own two arrows and their numbers
    const hit = [near, mid, far].filter((m) => m.hp < 1e6).length;
    expect(hit).toBe(3);
    expect(game.dmgNums.length).toBe(skillStats('double-shot').hits * hit);
    expect(1e6 - near.hp).toBeGreaterThan(0);
    expect(1e6 - mid.hp).toBeGreaterThan(0);
    expect(far.hp).toBeLessThan(1e6);
    expect(player.castTotal).toBeCloseTo(useTime('double-shot'), 9); // the animation lasts its use time
  });

  it('the arrow flies to its target, so the hit lands when the bolt arrives', () => {
    arena();
    const m = dummy(160);
    game.shots.length = 0;
    game.dmgNums.length = 0;
    tap('z');
    step(Math.ceil(P.Z_WINDUP / P.STEP)); // the release frame
    expect(game.shots.length).toBe(1); // one arrow for the one target
    expect(m.hp).toBe(1e6); // ...in the air, so nothing has landed yet
    step(Math.ceil(0.1 / P.STEP)); // the bolt covers the 52px to the snail
    expect(game.shots.length).toBe(0);
    expect(m.hp).toBeLessThan(1e6);
  });

  it('the base shot costs no MP and its upgrade costs 5', () => {
    expect(SKILLS['quick-shot'].mp).toBe(0);
    expect(SKILLS['double-shot'].mp).toBe(5);
  });
});

describe('cast timing', () => {
  it('recovery only starts counting down once the use animation ends', () => {
    arena(20);
    dummy(150);
    cast('double-shot');
    const use = useTime('double-shot'), delay = delayTime('double-shot');
    expect(player.casting.useT).toBeCloseTo(use, 9);
    expect(player.casting.recoverT).toBeCloseTo(delay, 9);

    step(Math.floor((use - 0.1) / P.STEP)); // most of the use time
    expect(player.casting.useT).toBeGreaterThan(0);
    expect(player.casting.recoverT).toBeCloseTo(delay, 9);

    step(Math.ceil((use + delay) / P.STEP));
    expect(player.casting.useT).toBeLessThanOrEqual(0);
    expect(player.casting.recoverT).toBeLessThanOrEqual(0);
  });
});

describe('links after Rush Toss', () => {
  // W is Rising Arrows, upgraded to Skyward Assault by maxing it
  for (const [level, upgraded] of [[12, false], [20, true]] as const) {
    const name = upgraded ? 'Skyward Assault' : 'Rising Arrows';
    it(`${name} only works right after a Rush Toss, once per toss`, () => {
      arena(level);
      player.ranks['rising-arrows'] = true;
      if (upgraded) player.ranks['skyward-assault'] = true;
      const m = dummy(125);

      const mp = player.mp;
      tap('w');
      expect(player.mp).toBe(mp); // nothing without a Rush Toss
      expect(m.hp).toBe(1e6);

      rushToss();
      step(12);
      const hp = m.hp;
      tap('w');
      step(20);
      expect(m.hp).toBeLessThan(hp);

      step(15);
      player.cd['rising-arrows'] = 0;
      const hpAfter = m.hp;
      tap('w');
      step(20);
      expect(m.hp).toBe(hpAfter); // not again until the next Rush Toss
    });
  }

  it('Z during a Rush Toss casts Double Shot', () => {
    arena(12);
    player.ranks['rising-arrows'] = true;
    const m = dummy(125);
    rushToss();
    linksOpen();
    step(30); // let the tossed enemy land: the box is a short band around her
    const hp = m.hp;
    tap('z');
    step(15);
    expect(m.hp).toBeLessThan(hp);
    expect(player.linkFrom).toBe('double-shot');
  });

  it('Skyward Assault warps straight up a fixed height, hits, hovers its use time, then lands', () => {
    arena(20);
    player.ranks['rising-arrows'] = true;
    player.ranks['skyward-assault'] = true;
    const m = dummy(125);
    rushToss();
    linksOpen();
    const x = player.x, y = player.y, hp = m.hp;

    tap('w');
    expect(player.x).toBe(x);
    expect(y - player.y).toBeCloseTo(P.BARRAGE_UP, 0);

    let hoverFrames = 0;
    for (let i = 0; i < 45; i++) {
      const before = player.y;
      step();
      if (player.y === before && !player.onGround) hoverFrames++;
    }
    expect(hoverFrames).toBeGreaterThanOrEqual(16);
    expect(hoverFrames).toBeLessThanOrEqual(20);
    expect(player.onGround).toBe(true);
    expect(m.hp).toBeLessThan(hp);
  });

  it('after Skyward Assault, links read off the Assault, so a second one waits for a fresh Rush Toss', () => {
    arena(20);
    player.ranks['rising-arrows'] = true;
    player.ranks['skyward-assault'] = true;
    dummy(125);
    rushToss();
    linksOpen();
    expect(linkable('skyward-assault')).toBe(true);

    tap('w');
    expect(player.cast).toBe('barrage');
    expect(player.hang.t).toBeGreaterThan(0);
    expect(player.linkFrom).toBe('skyward-assault');
    expect(linkable('skyward-assault')).toBe(false);

    player.hang.t = 0; player.cast = null; player.castT = 0; player.casting.useT = 0;
    tap('w');
    expect(player.cast).not.toBe('barrage');
  });
});

describe('Rush Toss', () => {
  it('slides forward pushing enemies along, hits each once, and strikes once nothing chains off it', () => {
    arena(1);
    const m = dummy(130);
    const x0 = player.x;
    tap('q');
    const scooped = m.hp < 1e6;
    let launchedDuringSlide = false, pushed = false, hits = 0, hp = m.hp, mobX = m.x;
    const midSlide = Math.round(useTime('rush-toss') / P.STEP) - 1; // every frame of the slide but its last, where the strike lands
    for (let i = 0; i < midSlide && player.rush.t > 0; i++) {
      step(1);
      if (m.hp < hp) { hits++; hp = m.hp; }
      if (m.airTime > 0 && player.rush.t > 0) launchedDuringSlide = true;
      if (m.x > mobX + 1) pushed = true;
      mobX = m.x;
    }
    expect(player.x - x0).toBeGreaterThan(30);
    expect(pushed).toBe(true);
    expect(m.x).toBeGreaterThan(130);
    expect(launchedDuringSlide).toBe(false);
    expect(scooped).toBe(true);
    expect(hits).toBe(0); // the scoop hit it once, as it was picked up

    linksOpen();
    step(1);
    expect(m.hp).toBeLessThan(1e6);
    expect(m.airTime).toBeGreaterThan(0);
  });

  it('with Twin Echoes, the scoop lands its hits as a stack of two numbers', () => {
    arena(1);
    player.ranks['twin-echoes'] = true;
    dummy(130);
    game.dmgNums.length = 0;
    tap('q');
    step(6); // mid-slide, well before the toss
    expect(game.dmgNums.filter((d) => d.txt !== 'MISS').length).toBe(2); // 1 rush hit x 2 for the Echo
  });

  it('with Twin Echoes, the strike launches its target only once', () => {
    arena(1);
    player.ranks['twin-echoes'] = true;
    const m = dummy(130);
    tap('q');
    let launches = 0, air = m.airTime;
    for (let i = 0; i < 40; i++) {
      step(1);
      if (m.airTime > air) launches++; // a launch resets its air time
      air = m.airTime;
    }
    expect(launches).toBe(1);
  });

  it('covers its full distance even while pushing an enemy', () => {
    arena(1);
    dummy(player.x + 20);
    const x0 = player.x;
    tap('q');
    step(3); // mid-slide, pushing the enemy
    expect(player.rush.t).toBeGreaterThan(0);

    step(20);
    expect(player.rush.t).toBe(0);
    expect(player.x - x0).toBeGreaterThanOrEqual(P.RUSH_DIST - 4);
  });

  it('stops at the edge of a platform instead of sliding off', () => {
    arena(1);
    const g = ground(), width = g.w;
    g.w = 140;
    player.x = 120;
    tap('q');
    step(14);
    const x = player.x, onGround = player.onGround;
    g.w = width;
    expect(onGround).toBe(true);
    expect(x).toBeLessThanOrEqual(140);
  });
});

describe('Bolt Flurry', () => {
  it('fires a burst at the enemy ahead', () => {
    arena(30);
    player.ranks['bolt-flurry'] = true;
    const m = dummy(140);
    tap('z');
    step(10);
    expect(m.hp).toBeLessThan(1e6);
    expect(player.face).toBe(1);
  });
});

describe('Rush Toss and W', () => {
  it('Rush Toss strikes the enemy ahead and stuns it, then W launches and shoots it', () => {
    arena(20);
    player.ranks['rush-toss'] = true;
    player.ranks['rising-arrows'] = true;
    const m = dummy(140);
    tap('q');
    linksOpen();
    step(1);
    expect(m.hp).toBeLessThan(1e6);
    expect(m.airTime).toBeGreaterThan(0);

    const hp = m.hp;
    tap('w');
    step(5); // the volley lands on the cast, while the enemy is still airborne
    expect(m.hp).toBeLessThan(hp);
    expect(m.airTime).toBeGreaterThan(0);
  });
});

describe('Talon Dive (Q in the air)', () => {
  /** Level 20 with Rush Toss and Talon Dive learned. */
  function setup(): void {
    arena(20);
    player.ranks['rush-toss'] = true;
    player.ranks['talon-dive'] = true;
  }

  it('plunges you down and forward, then lands and rolls into the ground rush', () => {
    setup();
    tap('c'); // jump
    step(6);
    const y = player.y;
    tap('q');
    step(5); // past the windup
    expect(player.y).toBeGreaterThan(y + 4);
    expect(player.vx).not.toBe(0);

    step(24);
    expect(player.onGround).toBe(true);
    expect(player.diving).toBeFalsy();
  });

  it('rakes once per shot, so Twin Echoes doubles the number of hits', () => {
    setup();
    player.ranks['twin-echoes'] = true;
    dummy(160);
    player.y -= 30;
    player.onGround = false;
    player.vy = 0;
    game.dmgNums.length = 0;
    tap('q');
    step(7); // the rake's two hits, one per beat, and the rush's scoop: the toss hasn't landed yet
    expect(game.dmgNums.length).toBe(3); // 1 hit x 2 for the Echo, plus the rush's
  });

  it('starts the rush on the very frame it lands, and the rush strikes and opens the links', () => {
    setup();
    const m = dummy(160);
    player.y -= 30;
    player.onGround = false;
    player.vy = 0;
    tap('q');
    let landedFrame = -1, rushFrame = -1;
    for (let i = 0; i < 30 && rushFrame < 0; i++) {
      step(1);
      if (landedFrame < 0 && player.onGround) landedFrame = i;
      if (player.onGround && player.rush.t > 0) rushFrame = i;
    }
    expect(landedFrame).toBeGreaterThanOrEqual(0);
    expect(rushFrame).toBe(landedFrame);

    linksOpen();
    expect(m.hp).toBeLessThan(1e6);
    expect(player.linkFrom).toBe('talon-dive');
    expect(linkable('rising-arrows')).toBe(true);
    expect(linkHeld('rising-arrows')).toBe(false);
  });

  it('from high up, runs out in the air after its distance and just drops, with no roll or strike', () => {
    setup();
    const m = dummy(160);
    player.y -= 220;
    player.onGround = false;
    player.vy = 0;
    tap('q');
    let diveEndedInAir = false;
    for (let i = 0; i < 60 && !player.onGround; i++) {
      step(1);
      if (!player.diving) diveEndedInAir = true;
    }
    const travelled = player.diveDist;
    let rolled = false;
    for (let i = 0; i < 20; i++) {
      step(1);
      if (player.rush.t > 0) rolled = true;
    }
    expect(diveEndedInAir).toBe(true);
    expect(Math.abs(travelled - P.DIVE_DIST)).toBeLessThan(24);
    expect(rolled).toBe(false);
    expect(m.hp).toBe(1e6);
    expect(m.airTime).toBeLessThanOrEqual(0);
  });

  /** A dummy hanging in the air just ahead of you, the way a launch leaves it,
   *  with you up beside it ready to dive. */
  function hangingDummy(): ReturnType<typeof dummy> {
    const m = dummy(player.x + 30);
    m.y -= 50;
    m.airTime = Infinity;
    player.y -= 50;
    player.onGround = false;
    player.vy = 0;
    return m;
  }

  it('brings the airborne enemy it rakes down to the floor with you', () => {
    setup();
    const m = hangingDummy();
    tap('q');
    for (let i = 0; i < 40 && !player.onGround; i++) step(1);
    step(1); // (not long after: the roll's toss soon launches it again)
    expect(m.y + m.h).toBe(ground().y);
  });

  it('rolls the enemy it brought down along in front of you, for the toss', () => {
    setup();
    const m = hangingDummy();
    tap('q');
    for (let i = 0; i < 40 && !player.onGround; i++) step(1);
    step(5);
    expect(m.x).toBeGreaterThan(player.x);
  });

  it('leaves an enemy the rake kills where it was struck', () => {
    setup();
    const m = hangingDummy();
    m.hp = 1;
    tap('q');
    for (let i = 0; i < 40 && !player.onGround; i++) step(1);
    expect(game.mobs).not.toContain(m);
    expect(m.y + m.h).toBeLessThan(ground().y - 30); // not dragged down to the floor
  });

  it('measures its height from the platform under you, not the ground slab', () => {
    setup();
    const deck = { x: player.x - 40, y: ground().y - 140, w: 80, h: 16 };
    game.floor.platforms.push(deck);
    // just off the deck's surface: airborne, but only ~6px above it
    player.y = deck.y - player.h - 6;
    player.onGround = false;
    player.vy = 0;
    tap('q');
    expect(player.cast).not.toBe('dive'); // too low over the deck to dive
    player.y = deck.y - player.h - 24; // a jump's peak above the deck
    tap('q');
    expect(player.cast).toBe('dive');
  });
});

describe('Cyclone Sweep (W in the air)', () => {
  it('hits the enemies around you without launching them', () => {
    arena(20);
    player.ranks['rush-toss'] = true;
    player.ranks['rising-arrows'] = true;
    player.ranks['cyclone-sweep'] = true;
    const m = dummy(140);
    tap('c');
    step(8);
    const hp = m.hp;
    tap('w');
    step(4);
    expect(m.hp).toBeLessThan(hp);
    expect(m.airTime).toBe(0);
  });
});

describe('queued presses', () => {

  it('Z pressed mid-rush waits, then fires the moment the slide ends', () => {
    arena(20);
    player.ranks['rush-toss'] = true;
    player.ranks['rising-arrows'] = false;
    dummy(200);
    tap('q');
    step(2);
    tap('z');
    expect(player.casting.queued).toBe('quick-shot');
    expect(player.cast).toBe('rush');

    let firedAfter = -1;
    for (let i = 0; i < 30 && firedAfter < 0; i++) {
      step(1);
      if (player.cast === 'shoot') firedAfter = i;
    }
    expect(firedAfter).toBeGreaterThanOrEqual(0);
    expect(player.rush.t).toBeLessThanOrEqual(0);
  });

  it('Z pressed during a rush fires as its use time ends', () => {
    arena(20);
    player.ranks['rush-toss'] = true;
    player.ranks['rising-arrows'] = false;
    tap('q');
    step(1);
    tap('z');
    expect(player.cast).toBe('rush');
    linksOpen();
    step(1);
    expect(player.cast).toBe('shoot');
  });

  it('the Z chained off a rush ends its links, and a second Z is a fresh shot', () => {
    arena(20);
    player.ranks['rush-toss'] = true;
    player.ranks['rising-arrows'] = false;
    dummy(200);
    tap('q');
    for (let i = 0; i < 30 && (player.rush.t > 0 || player.cast === 'rush'); i++) step(1);
    tap('z');
    step(1);
    expect(player.linkFrom).toBe('double-shot');
    expect(player.cast).toBe('shoot');
    tap('z');
    expect(player.cast).toBe('shoot');
  });
});


describe('Electric Blitz (Q upgrade)', () => {
  const SLIDE_FRAMES = 22; // the whole slide, from the cast to the strike at its end

  function setup(): void {
    arena(20);
    player.ranks['rush-toss'] = true;
    player.ranks['electric-blitz'] = true;
  }

  it('replaces Rush Toss on Q and starts with two charges', () => {
    setup();
    expect(activeSkill('rush-toss').id).toBe('electric-blitz');
    expect(player.blitz.charges).toBe(P.BLITZ_MAX);
    expect(P.BLITZ_MAX).toBe(2);
    expect(P.BLITZ_CHARGE_T).toBe(4);
  });

  it('spends a charge per use, and does nothing with none left', () => {
    setup();
    const m = dummy(140);
    tap('q');
    step(SLIDE_FRAMES);
    expect(player.blitz.charges).toBe(1);
    expect(m.hp).toBeLessThan(1e6);

    step(10);
    tap('q');
    step(SLIDE_FRAMES);
    expect(player.blitz.charges).toBe(0);

    tap('q');
    step(1);
    expect(player.rush.t).toBe(0);
    expect(player.readyT['rush-toss']).toBe(0); // no ready flash: nothing came off cooldown
  });

  it('stands still while the bolt builds, then is fired the blitz\'s distance along it', () => {
    setup();
    const x0 = player.x;
    tap('q');
    step(Math.floor(P.BLITZ_BUILD * 30) - 2); // still building
    expect(player.x).toBe(x0);
    expect(player.rush.t).toBe(0);
    step(SLIDE_FRAMES);
    expect(player.x - x0).toBeGreaterThanOrEqual(P.BLITZ_DIST - 4);
  });

  it('recharges one charge every 4 seconds, flashing the icon', () => {
    setup();
    player.blitz.charges = 0;
    player.blitz.t = 0;
    for (let i = 0; i < P.BLITZ_CHARGE_T * 30 + 2 && player.blitz.charges === 0; i++) step(1);
    expect(player.blitz.charges).toBe(1);
    expect(player.readyT['rush-toss']).toBeGreaterThan(0);
  });

  it('a linked skill fills the recharging charge at once', () => {
    setup();
    player.blitz.charges = 1;
    player.blitz.t = 3;
    player.linkFrom = 'rush-toss';
    player.ranks['rising-arrows'] = true;
    player.casting.useT = 0;
    cast('rising-arrows');
    expect(player.blitz.t).toBe(4);
  });
});

describe('rush carry', () => {
  it('an enemy the slide would kill rides along alive, then dies when the carry ends', () => {
    arena(20);
    player.ranks['rush-toss'] = true;
    const m = dummy(player.x + 24);
    m.hp = 1;
    const x0 = m.x;
    tap('q');
    let framesCarriedAlive = 0;
    for (let i = 0; i < 40 && (player.rush.t > 0 || i < 2); i++) {
      step(1);
      if (game.mobs.includes(m) && player.rush.carry.some((c) => c.m === m)) framesCarriedAlive++;
    }
    const moved = m.x - x0;
    step(30);
    expect(framesCarriedAlive).toBeGreaterThan(2);
    expect(moved).toBeGreaterThan(10);
    expect(game.mobs).not.toContain(m);
  });

  it('an enemy you carry can\'t hurt you, even held right against you', () => {
    arena(20);
    player.ranks['rush-toss'] = true;
    spawnMob({ x: player.x + 24, y: ground().y, types: [SNAIL.name] } as never, SNAIL);
    const m = game.mobs[game.mobs.length - 1];
    m.hp = m.hpMax = 1e9;
    setKey('rush-toss', true); // hold Q: keep carrying it
    step(1);                   // the rush lifts it, and its bite lands
    const hp = player.hp;      // from here on, it's carried and harmless
    let framesCarried = 0;
    const slideFrames = Math.round(useTime('rush-toss') / P.STEP);
    for (let i = 0; i < slideFrames; i++) { // the length of the carry
      m.atkCd = 0; // always ready to bite,
      player.invuln = 0; // and you're never between hits
      step(1);
      if (player.rush.carry.some((c) => c.m === m)) framesCarried++;
    }
    expect(framesCarried).toBeGreaterThan(slideFrames / 2);
    expect(player.hp).toBe(hp);
  });
});

describe('E: Crystal Tide on the ground, Ember Rain in the air', () => {
  function setup(): void {
    arena(10);
    player.ranks['crystal-tide'] = true;
    player.ranks['ember-rain'] = true;
  }

  it('Crystal Tide strikes the enemies in front as its wave reaches them', () => {
    setup();
    const ahead = dummy(140), behind = dummy(60);
    tap('e');
    expect(ahead.hp).toBe(1e6); // the wave hasn't reached it yet

    step(Math.ceil(0.3 / P.STEP));
    expect(ahead.hp).toBeLessThan(1e6);
    expect(behind.hp).toBe(1e6);
    expect(player.cd['crystal-tide']).toBeGreaterThan(4); // a long cooldown
  });

  it('Ember Rain hops you up without freezing you, and hits only the enemy beneath', () => {
    setup();
    const under = dummy(100), beside = dummy(100 + P.PLUNGE_W); // well outside the column
    tap('c');
    step(8);
    const top = player.y;
    player.vx = 40;
    tap('e');
    step(1);
    expect(top - player.y).toBeGreaterThan(4); // a clear hop...
    expect(top - player.y).toBeLessThan(20);
    expect(player.vy).toBeLessThan(0);

    step(10);
    expect(player.vy).toBeGreaterThan(0); // ...then you fall, still moving
    expect(player.vx).not.toBe(0);

    step(4);
    expect(under.hp).toBeLessThan(1e6);
    expect(beside.hp).toBe(1e6);

    step(30);
    expect(player.onGround).toBe(true);
  });

  it('Ember Rain sets the enemy beneath it burning, not the one beside it', () => {
    setup();
    const under = dummy(100), beside = dummy(100 + P.PLUNGE_W); // well outside the column
    tap('c');
    step(8);
    tap('e');
    step(1);
    expect(stacksOf(under, 'burn')).toBe(P.EMBER_BURN_STACKS);
    expect(stacksOf(beside, 'burn')).toBe(0);
  });

  it("Ember Rain's burn lasts its own time and ticks at its own rate", () => {
    setup();
    const under = dummy(100);
    tap('c');
    step(8);
    tap('e');
    step(1);
    const burn = under.effects!.find((e) => e.kind === 'burn')!;
    expect(burn.t).toBeGreaterThan(P.EMBER_BURN_DUR - 0.1);
    expect(burn.dot).toBe(P.EMBER_BURN_DOT);
  });

  it('the two forms cool down separately, and the bar shows the form you are in', () => {
    setup();
    tap('e');
    step(6);
    expect(player.cd['crystal-tide']).toBeGreaterThan(4);
    expect(player.cdMax['crystal-tide']).toBe(P.TIDE_CD);
    expect(player.cd['crystal-tide.air']).toBe(0);

    // jump: in the air, Ember Rain fires despite the leap's cooldown
    player.casting.useT = 0;
    player.casting.recoverT = 0;
    tap('c');
    step(8);
    const y = player.y;
    tap('e');
    step(1);
    expect(player.y).toBeLessThan(y);
    expect(player.cast).toBe('barrage');
    expect(cdSlot('crystal-tide')).toBe('crystal-tide.air');
    expect(cdSlot('crystal-tide', false)).toBe('crystal-tide');
  });
});



describe('Talon Dive follow-ups', () => {
  it('fire off its landing, not its coil, and a Double Shot pressed mid-plunge waits out the landing roll', () => {
    arena(20);
    player.ranks['rush-toss'] = true;
    player.ranks['talon-dive'] = true;
    dummy(150);
    tap('c');
    step(8);
    tap('q');
    expect(linkable('rising-arrows')).toBe(true);
    expect(linkHeld('rising-arrows')).toBe(true); // held until the landing

    step(4);
    tap('z');
    expect(player.casting.queued).toBe('quick-shot');
    let rolled = false, firedWhileRolling = false;
    for (let i = 0; i < 40 && player.casting.queued; i++) {
      step(1);
      if (player.onGround && player.rush.t > 0) rolled = true;
      if (player.cast === 'shoot' && player.rush.t > 0) firedWhileRolling = true;
    }
    expect(rolled).toBe(true);
    expect(firedWhileRolling).toBe(false);
    expect(player.cast).toBe('shoot');
  });
});

describe('Trefoil Tempest (R)', () => {
  const STORM_FRAMES = Math.ceil((0.7 + 6 * NUM_GAP) / P.STEP); // all 6 hits land

  it('hits every enemy caught in the sweep', () => {
    arena(25);
    player.ranks['trefoil-tempest'] = true;
    const a = dummy(130), b = dummy(170);
    stockFervor();
    tap('r');
    step(STORM_FRAMES);
    expect(a.hp).toBeLessThan(1e6);
    expect(b.hp).toBeLessThan(1e6);
  });

  it('spends 10 Fervor', () => {
    arena(25);
    player.ranks['trefoil-tempest'] = true;
    stockFervor(12);
    tap('r');
    expect(player.fervor).toBe(2);
  });

  it('crits with the Fervor it had before spending it', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.7); // a 70% roll
    const stormDamage = (stacks: number): number => {
      arena(25);
      player.ranks['trefoil-tempest'] = true;
      const m = dummy(130);
      stockFervor(stacks);
      tap('r');
      step(STORM_FRAMES);
      return 1e6 - m.hp;
    };
    const at10 = stormDamage(10); // 65% crit chance: the 70% roll misses
    const at12 = stormDamage(12); // 75% crits, though only 2 stacks (25%) are left after spending
    vi.restoreAllMocks();
    expect(at12 / at10).toBeCloseTo(2, 2);
  });

  it('has no cooldown', () => {
    arena(25);
    player.ranks['trefoil-tempest'] = true;
    stockFervor();
    tap('r');
    expect(player.cd['trefoil-tempest']).toBe(0);
  });

  it('does nothing with fewer than 10 Fervor', () => {
    arena(25);
    player.ranks['trefoil-tempest'] = true;
    stockFervor(9);
    tap('r');
    expect(player.cast).toBe(null);
  });
});

describe('Haste (passive)', () => {
  it('makes use times 20% shorter at rank 3, but leaves cooldowns alone', () => {
    arena(25);
    dummy(130);
    player.ranks['trefoil-tempest'] = true;
    const castFresh = (key: 'double-shot' | 'trefoil-tempest'): void => {
      player.casting.useT = 0;
      player.casting.recoverT = 0;
      player.cd['trefoil-tempest'] = 0;
      cast(key);
    };

    castFresh('double-shot');
    const shotUse = player.casting.useT;
    expect(shotUse).toBeGreaterThan(0.1);
    expect(player.cd['double-shot']).toBe(0); // Double Shot is paced by its use time alone
    castFresh('trefoil-tempest');
    const tempestUse = player.casting.useT, tempestCd = player.cd['trefoil-tempest'];

    player.ranks['haste'] = true;
    castFresh('trefoil-tempest');
    expect(player.casting.useT).toBeCloseTo(tempestUse / 1.2, 6);
    expect(player.cd['trefoil-tempest']).toBe(tempestCd);
    castFresh('double-shot');
    expect(player.casting.useT).toBeCloseTo(shotUse / 1.2, 6);
  });
});


describe('Rush Toss carrying enemies', () => {

  it('scoops up an enemy just behind you', () => {
    arena(1);
    const behind = dummy(95);
    player.x = 100;
    tap('q');
    step(14);
    expect(behind.hp).toBeLessThan(1e6);
    expect(behind.x).toBeGreaterThan(100);
  });

  it('a carried enemy is always left standing on its own platform', () => {
    let runs = 0;
    const bad: string[] = [];
    for (const n of [1, 2, 3, 4]) {
      for (let k = 0; k < 10; k++) {
        for (const face of [1, -1] as const) {
          release();
          gotoPlace(climb(n));
          const m = game.mobs.filter((x) => !x.fly && !x.training)[k];
          if (!m) continue;
          player.invuln = 1e9;
          player.mp = 999;
          player.ranks['rush-toss'] = true;
          player.cd['rush-toss'] = 0;
          player.casting.useT = 0;
          // stand just beside the enemy, facing it
          player.x = m.x - face * 14;
          player.y = m.y + m.h - player.h;
          player.vy = 0;
          player.face = face;
          player.onGround = true;
          player.climb = null;
          step(1);
          if (!player.onGround) continue;

          runs++;
          tap('q');
          step(60);
          if (!game.mobs.includes(m)) continue; // killed
          const home = game.floor.platforms.filter((p) => !p.inner && p.block === m.spawn?.block && m.x >= p.x && m.x < p.x + p.w);
          const standing = home.some((p) => Math.abs(surfaceYAt(p, m.x) - (m.y + m.h)) < 3);
          if (!standing) bad.push(`floor ${n}, enemy ${k}, facing ${face}`);
        }
      }
    }
    expect(runs).toBeGreaterThan(10);
    expect(bad).toEqual([]);
  });
});

describe('Glide and Acrobatics (bought with SP, not given)', () => {
  /** Hang on the first rope or ladder, just above its foot. */
  function hangOnRope(): void {
    const c = [...game.floor.ropes, ...game.floor.ladders][0];
    player.climb = c;
    player.x = c.x;
    player.y = c.y2 - player.h - 1;
    player.onGround = false;
    player.vx = 0;
    player.vy = 0;
  }
  afterEach(() => release());

  it('without Acrobatics, Up + Jump on a rope does not rush', () => {
    arena(10);
    player.ranks['acrobatics'] = false;
    hangOnRope();
    setKey('up', true);
    tap('c');
    expect(player.climbRush).toBeFalsy();
  });

  it('with it, Up + Jump rushes up the rope, trailing green rising streaks', () => {
    arena(10);
    player.ranks['acrobatics'] = true;
    hangOnRope();
    setKey('up', true);
    tap('c');
    expect(player.climbRush).toBeTruthy();
    expect(game.fx.some((f) => f.type === 'climbRise')).toBe(true);
  });

  it('the rush pops you off the top high enough for Talon Dive', () => {
    arena(30);
    player.ranks['acrobatics'] = true;
    player.ranks['rush-toss'] = true;
    player.ranks['talon-dive'] = true;
    hangOnRope();
    setKey('up', true);
    tap('c');
    for (let i = 0; i < 120 && (player.climb || player.vy >= 0); i++) step(1); // up the rope, then off the top
    setKey('up', false);
    for (let i = 0; i < 60 && player.vy < 0; i++) step(1); // rise to the pop's peak
    game.fx.length = 0;
    tap('q');
    expect(game.fx.some((f) => f.type === 'diveWindup')).toBe(true);
  });

  it('Acrobatics does not speed up a plain climb (it only gives the rush)', () => {
    const climbOneFrame = (acrobatics: boolean): number => {
      arena(10);
      player.ranks['acrobatics'] = acrobatics;
      hangOnRope();
      const y = player.y;
      setKey('up', true);
      step(1);
      setKey('up', false);
      return y - player.y;
    };
    expect(climbOneFrame(true)).toBeCloseTo(climbOneFrame(false), 2);
  });
});

describe('a Double Shot at nothing', () => {
  it('still fires its volley at nothing', () => {
    arena(1);
    game.fx.length = 0;
    game.shots.length = 0;
    tap('z');
    step(Math.ceil(P.Z_WINDUP / P.STEP)); // the release
    // a whiff is a single arrow flying out across the range, not a volley
    expect(game.shots.length).toBe(1);
    expect(game.shots[0].t).toBeGreaterThan(0); // and it has the range to fly
    expect(game.fx.some((f) => f.type === 'muzzle')).toBe(true);
  });
});


describe('Trefoil Tempest is a committed cast', () => {
  it('locks you in place, invulnerable for the whole cast', () => {
    arena(20);
    player.ranks['trefoil-tempest'] = true;
    dummy(140);
    stockFervor();
    tap('r');
    expect(player.cast).toBe('shoot');
    expect(player.casting.useT).toBeGreaterThan(0);
    expect(player.invuln).toBeGreaterThan(0);
    expect(player.invuln).toBeGreaterThanOrEqual(player.castT - 1e-9);
  });

  it('the invulnerability ends with the storm', () => {
    arena(20);
    player.ranks['trefoil-tempest'] = true;
    dummy(140);
    player.invuln = 0;
    stockFervor();
    tap('r');
    step(43); // the 1.4s storm plays out
    expect(player.invuln).toBeLessThanOrEqual(0);
  });

  it('in midair it pins you completely (no falling, no drift), then you fall', () => {
    arena(20);
    player.ranks['trefoil-tempest'] = true;
    stockFervor();
    tap('c');
    step(7); // near the jump's top
    tap('r');
    expect(player.casting.freeze).toBeTruthy();
    expect(player.vy).toBe(0);
    const y = player.y;
    step(10); // half the storm
    expect(player.y).toBe(y);
    expect(player.vy).toBe(0);
    step(11); // the rest of the 0.7s cast
    expect(player.casting.freeze).toBeFalsy();
    expect(player.y).toBeGreaterThan(y);
  });
});

describe('recovery (delay) after the Q rushes', () => {
  it('Rush Toss ends in its own recovery, which outlasts the slide', () => {
    arena(20);
    dummy(150);
    const recovery = delayTime('rush-toss');
    expect(recovery).toBeLessThanOrEqual(0.6 + 1e-9);
    cast('rush-toss');
    expect(player.casting.recoverT).toBe(recovery);
    expect(player.casting.useT).toBeGreaterThan(0);
  });

  it('Electric Blitz carries the same recovery', () => {
    arena(20);
    const recovery = delayTime('rush-toss');
    player.ranks['rush-toss'] = false;
    player.ranks['electric-blitz'] = true;
    expect(delayTime('electric-blitz')).toBe(recovery);
  });

  it('Haste (rank 3) makes it 20% shorter', () => {
    arena(20);
    player.ranks['electric-blitz'] = true;
    player.ranks['haste'] = true;
    expect(delayTime('electric-blitz')).toBeCloseTo(0.5 / 1.2, 6);
  });
});

describe('the kit\'s hits and damage', () => {

  it('a Blitz rush strikes the enemy it carries', () => {
    arena(20);
    player.ranks['electric-blitz'] = true;
    const m = dummy(140);
    tap('q');
    step(24); // the slide ends and both strikes land
    expect(m.hp).toBeLessThan(1e6);
  });
});

describe('Ember Rain', () => {
  /** In the air, 120px above the ground at x = 140. */
  function highUp(): void {
    arena(30);
    player.ranks['ember-rain'] = true;
    player.y = ground().y - player.h - 120;
    player.onGround = false;
    player.x = 140;
  }

  it('strikes 6 enemies stacked in the column, sparing the 7th', () => {
    highUp();
    // one column of seven, all well inside the reach, so the target cap is the
    // only thing deciding who is hit (the sort takes them nearest-below first)
    const stack = Array.from({ length: 7 }, (_, i) => {
      const m = dummy(140);
      m.y = player.y + player.h + 10 + i;
      return m;
    });
    tap('e');
    step(6);
    expect(stack.filter((m) => m.hp < 1e6).length).toBe(6);
  });

  it('reaches 88px below your feet (it was 176)', () => {
    highUp();
    const near = dummy(140);
    near.y = player.y + player.h + 10; // right below
    const far = dummy(140); // on the ground, about 100px down
    player.x = 140;
    tap('e');
    step(3); // the strike lands a beat after the cast
    expect(near.hp).toBeLessThan(1e6);
    expect(far.hp).toBe(1e6);
  });

});

describe('Twin Echoes\' shadow arrows', () => {
  afterEach(() => vi.restoreAllMocks());

  /** Fire a full Double Shot (with the shadow) at one enemy; returns its damage numbers. */
  function volley() {
    arena(20);
    player.ranks['twin-echoes'] = true;
    const m = dummy(140);
    player.x = m.x - 40;
    game.dmgNums.length = 0;
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // no crits or misses
    tap('z');
    step(Math.ceil((P.Z_WINDUP + 0.4) / P.STEP));
    return game.dmgNums.filter((d) => d.txt !== 'MISS');
  }



  it('the shadow hits as hard as the base arrow', () => {
    const nums = volley();
    for (const d of nums) expect(Math.abs(d.v - nums[0].v)).toBeLessThanOrEqual(1);
  });
});

describe('Bolt Flurry', () => {
  /** Every damage number shown over the next second. */
  function numbersOverASecond(): Set<{ x: number }> {
    const seen = new Set<{ x: number }>();
    for (let i = 0; i < 60; i++) {
      step(1);
      for (const d of game.dmgNums) seen.add(d);
    }
    return seen;
  }


  it('lands its 4 hits on every target, not split between them', () => {
    arena(70);
    player.ranks['bolt-flurry'] = true;
    const a = dummy(150), b = dummy(170);
    game.dmgNums.length = 0;
    tap('z');
    const seen = [...numbersOverASecond()];
    // numbers fan out sideways, so count each by the enemy it's nearest
    const nearA = seen.filter((d) => Math.abs(d.x - a.x) < Math.abs(d.x - b.x)).length;
    expect(nearA).toBe(4);
    expect(seen.length - nearA).toBe(4);
  });

  it('with Twin Echoes, flies two volleys a little apart (so both show), and lands all 8 hits', () => {
    arena(70);
    player.ranks['bolt-flurry'] = true;
    player.ranks['twin-echoes'] = true;
    const m = dummy(160);
    game.shots.length = 0;
    game.dmgNums.length = 0;
    tap('z');
    expect(game.shots.length).toBe(2);
    for (const s of game.shots) expect(s.sprite).toBe('flurry');
    expect(new Set(game.shots.map((s) => Math.round(s.y))).size).toBe(2);
    expect(shotCount(skillStats('double-shot'))).toBe(8);
    expect(numbersOverASecond().size).toBe(8);
    expect(m.hp).toBeLessThan(1e6);
  });

  it('with Twin Echoes, its 8 hits form one 8-high stack, not two 4-high ones', () => {
    arena(70);
    player.ranks['bolt-flurry'] = true;
    player.ranks['twin-echoes'] = true;
    dummy(160);
    game.dmgNums.length = 0;
    tap('z');
    // each number's height above the enemy, taken on the frame it appears
    const seen = new Map<(typeof game.dmgNums)[number], number>();
    for (let i = 0; i < 60; i++) {
      step(1);
      for (const d of game.dmgNums) if (!seen.has(d)) seen.set(d, d.y);
    }
    const lines = [...seen.values()].sort((a, b) => b - a); // the bottom line first
    expect(lines.length).toBe(8);
    // one column: eight lines, each NUM_LINE above the one below it
    const gaps = lines.slice(1).map((y, i) => Math.round(lines[i] - y));
    expect(gaps).toEqual(new Array(7).fill(NUM_LINE));
  });
});

describe('Glide', () => {
  it('you can turn round mid-Glide, and the tumble keeps its momentum', () => {
    arena(20);
    player.ranks['feather-step'] = true;
    player.face = 1;
    tap('c');
    step(8);
    tap('d');
    step(1);
    expect(player.casting.key).toBe('feather-step');
    expect(player.casting.useT).toBeGreaterThan(0);
    expect(player.vx).toBeGreaterThan(0);
    setKey('left', true);
    step(1);
    setKey('left', false);
    expect(player.face).toBe(-1);
    expect(player.vx).toBeGreaterThan(0);
    expect(player.onGround).toBe(false);
  });

  it('a rope you fly past on the way up takes over from it', () => {
    arena(1);
    const g = ground();
    game.floor.ropes.length = 0;
    game.floor.ladders.length = 0;
    game.floor.ropes.push({ x: player.x, y1: g.y - 90, y2: g.y });
    player.y = g.y - player.h - 10;
    player.onGround = false;
    player.vx = 0;
    player.vy = -60;
    tap('d');
    expect(player.cast).toBe('jump');
    expect(player.casting.useT).toBeGreaterThan(0);

    setKey('up', true);
    player.x = game.floor.ropes[0].x;
    step(1);
    expect(player.climb).not.toBe(null); // grabbed mid-Glide
    expect(player.casting.useT).toBe(0); // which ends the Glide
    expect(player.casting.key).toBe(null);

    const y = player.y;
    step(8);
    setKey('up', false);
    expect(player.climb).not.toBe(null);
    expect(player.y).toBeLessThan(y - 10); // and Up keeps climbing
  });
});

describe('Crystal Tide', () => {
  it('keeps you on the ground', () => {
    arena(20);
    player.ranks['crystal-tide'] = true;
    const feet = player.y;
    tap('e');
    step(Math.ceil(useTime('crystal-tide') / P.STEP));
    expect(player.y).toBe(feet);
  });

  it('stops your run, so you stay in place', () => {
    arena(20);
    player.ranks['crystal-tide'] = true;
    player.vx = 200;
    tap('e');
    const x = player.x;
    step(6);
    expect(Math.abs(player.x - x)).toBeLessThan(1);
  });
});

describe('the aerial kit plants you (momentum from a run or jump is dropped)', () => {
  it('Cyclone Sweep holds its spot', () => {
    arena(30);
    player.ranks['rising-arrows'] = true;
    player.ranks['cyclone-sweep'] = true;
    tap('c');
    step(6);
    player.vx = 180;
    player.vy = -60;
    tap('w');
    expect(player.vx).toBe(0);
    expect(player.vy).toBeGreaterThan(-60); // gravity picks back up next frame; the upward push is gone
    const x = player.x;
    step(6);
    expect(Math.abs(player.x - x)).toBeLessThan(1);
  });

  it('Talon Dive hangs frozen through its coil, then plunges down and forward at 45 degrees', () => {
    arena(20);
    player.ranks['rush-toss'] = true;
    player.ranks['talon-dive'] = true;
    tap('c');
    step(6);
    player.vx = 180;
    player.vy = -60;
    tap('q');
    expect(player.vx).toBe(0);
    expect(player.vy).toBeGreaterThan(-60);
    expect(player.diving).toBeFalsy();
    step(2); // the 0.1s coil is the first three frames
    expect(player.diving).toBeFalsy();
    expect(player.vx).toBe(0);
    step(2);
    expect(player.diving).toBeTruthy();
    expect(player.vx).toBeGreaterThan(100);
    expect(player.vy).toBeGreaterThan(100);
  });
});

describe('Rising Arrows and Skyward Assault', () => {
  it('carry no cooldown: the next Rush Toss can fire the Volley again at once', () => {
    arena(20);
    player.ranks['rush-toss'] = true;
    player.ranks['rising-arrows'] = true;
    player.ranks['skyward-assault'] = true;
    tap('q');
    linksOpen();
    tap('w');
    expect(player.cast).toBe('barrage');
    expect(player.cd['rising-arrows']).toBe(0);

    while (!player.onGround) step(1); // back on the ground, so Q is Rush Toss again
    step(60); // Rush Toss's 3s cooldown runs out
    tap('q');
    linksOpen();
    tap('w');
    expect(player.cast).toBe('barrage');
    expect(player.cd['rising-arrows']).toBe(0);
  });
});


describe('Jump is movement, not a skill', () => {
  it('a jump pressed during a skill\'s use time is dropped, not buffered', () => {
    arena(20);
    dummy(150);
    tap('z');
    expect(player.casting.useT).toBeGreaterThan(0);
    tap('c');
    expect(player.onGround).toBe(true);
    expect(player.casting.queued).toBe(null);
    while (player.casting.useT > 0) step(1);
    step(14);
    expect(player.onGround).toBe(true);
  });

  it('once movement is free, it jumps on the press', () => {
    arena(20);
    dummy(150);
    tap('z');
    while (player.casting.useT > 0) step(1);
    step(14); // and its recovery
    tap('c');
    expect(player.onGround).toBe(false);
    expect(player.vy).toBeLessThan(0);
  });
});


describe('a ground rush into the map\'s edge', () => {
  /** Rush right from 30px short of the map's right edge, an enemy just ahead. */
  function rushIntoEdge(blitz: boolean): ReturnType<typeof dummy> {
    arena(20);
    player.ranks['electric-blitz'] = blitz;
    player.x = WORLD.w - 30;
    const m = dummy(WORLD.w - 14);
    tap('q');
    step(Math.ceil(useTime(blitz ? 'electric-blitz' : 'rush-toss') / P.STEP));
    return m;
  }

  it('Electric Blitz stops at the edge instead of pushing into it', () => {
    rushIntoEdge(true);
    expect(player.vx).toBe(0);
  });

  it('Electric Blitz keeps the carried enemy in front of you at the edge', () => {
    const m = rushIntoEdge(true);
    expect(m.x).toBeGreaterThan(player.x);
  });

  it('Rush Toss stops at the edge instead of pushing into it', () => {
    rushIntoEdge(false);
    expect(player.vx).toBe(0);
  });
});

describe('Electric Blitz on a 2:1 slope', () => {
  /** Blitz from the flat foot of the floor's first steep (2:1) ramp, up it.
   *  Returns how far the feet rose. */
  function blitzUpRamp(): number {
    arena(60);
    gotoPlace(climb(2));
    game.mobs = [];
    game.floor.spawns = [];
    player.ranks['rush-toss'] = true;
    player.ranks['electric-blitz'] = true;
    // a ramp's low end, with a flat tile of the same block at its foot
    const tiles = game.floor.platforms;
    const footOf = (r: typeof tiles[number]): typeof tiles[number] | undefined => tiles.find((q) =>
      !q.slope && !q.inner && q.block === r.block
      && (r.dir === 1 ? q.x + q.w === r.x : q.x === r.x + r.w)
      && Math.abs(surfaceYAt(q, q.x + q.w / 2) - surfaceYAt(r, r.dir === 1 ? r.x : r.x + r.w)) < 1);
    const ramp = tiles.find((p) => p.slope && (p.run ?? 2) === 2 && p.part === 0 && footOf(p))!;
    const foot = footOf(ramp)!;
    const dir = ramp.dir!;
    // stand on the flat foot, just short of the ramp, facing up it
    player.x = dir === 1 ? ramp.x - 6 : ramp.x + ramp.w + 6;
    player.y = surfaceYAt(foot, player.x) - player.h;
    player.vx = 0;
    player.vy = 0;
    player.onGround = true;
    player.face = dir;
    step(2);
    const feet = player.y + player.h;
    tap('q');
    step(Math.ceil(useTime('electric-blitz') / P.STEP));
    return feet - (player.y + player.h);
  }

  it('climbs the ramp instead of stopping at its foot', () => {
    expect(blitzUpRamp()).toBeGreaterThan(8);
  });
});

describe('Haste speeds up the whole attack, not just its length', () => {
  afterEach(() => { player.ranks['haste'] = false; });

  /** Frames after pressing Z until the arrow leaves the bow. */
  function framesToRelease(): number {
    game.shots.length = 0;
    tap('z');
    let frames = 0;
    while (game.shots.length === 0 && frames < 30) {
      step(1);
      frames++;
    }
    return frames;
  }

  it('the attack speed is 1.2 with Haste', () => {
    arena();
    player.ranks['haste'] = true;
    expect(atkSpeed()).toBeCloseTo(1.2, 9);
  });

  it('a hasted arrow leaves the bow sooner', () => {
    arena();
    dummy(160);
    const plain = framesToRelease();
    step(30);
    player.ranks['haste'] = true;
    expect(framesToRelease()).toBeLessThan(plain);
  });

  it('the toss that ends a rush is shorter with Haste', () => {
    arena();
    player.ranks['haste'] = true;
    expect(tossTime()).toBeCloseTo(P.TOSS_T / 1.2, 9);
  });
});
