import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { arena, climb, dummy, ground, memoryStorage, SNAIL, step, tap } from './helpers';
import { MOB_TYPES, P } from '../src/config';
import { confirmUi } from '../src/confirm';
import { visitSage } from '../src/sage';
import { skillStatus } from '../src/skillscreen';
import { hurtPlayer } from '../src/boss';
import { killMob } from '../src/combat';
import { baseWatt, clearGear, dropTable, equip, gear, gearDrops, gearFor, gearDef, unequip, wear } from '../src/gear';
import { SLOTS, addTrophy, inventory, trophyCount } from '../src/inventory';
import { WORN_SLOTS } from '../src/pausemenu';

/** The gear levels sitting in the grid (a slot's `count` for a potion stack). */
const levels = (i = -1): number[] | number => {
  const l = inventory.map((s) => (s.what === 'gear' ? s.gear.lvl : s.count));
  return i < 0 ? l : l[i];
};
import { apply, clearSave, hasSave, load, migrate, save, snapshot } from '../src/save';
import { gainExp, game, gotoPlace, player, spawnMob } from '../src/state';
import { lastTown, samePlace, START } from '../src/world';
import type { Mob } from '../src/types';
import { activeSkill, advanceJob, canAdvance, JOBS, nextJob, recalcStats, STAT_GAIN, mobExp, skillStats, shotCount, skillRows, spendSkill, spendStat, STAT_KEYS } from '../src/progress';
import { sfx } from '../src/audio';

describe('the Z slot', () => {
  it('starts as Quick Shot', () => {
    arena(1);
    player.ranks['double-shot'] = false;
    expect(activeSkill('quick-shot').id).toBe('quick-shot');
  });

  it('Quick Shot is one hit on one target', () => {
    arena(1);
    player.ranks['double-shot'] = false;
    expect(skillStats('quick-shot').targets).toBe(1);
    expect(skillStats('quick-shot').hits).toBe(1);
  });

  it('offers Double Shot from Lv.1', () => {
    arena(1);
    player.ranks['double-shot'] = false;
    player.sp = 1;
    expect(skillRows().some((r) => r.key === 'double-shot' && r.action !== '')).toBe(true);
  });

  it('Double Shot costs one SP', () => {
    arena(1);
    player.ranks['double-shot'] = false;
    player.sp = 1;
    spendSkill('double-shot');
    expect(player.sp).toBe(0);
  });

  it('Double Shot replaces Quick Shot on Z', () => {
    arena(1);
    player.ranks['double-shot'] = false;
    player.sp = 1;
    spendSkill('double-shot');
    expect(activeSkill('quick-shot').id).toBe('double-shot');
  });

  it('Double Shot hits three targets', () => {
    arena(1);
    expect(skillStats('double-shot').targets).toBe(3);
  });

  it('Bolt Flurry is not offered before Double Shot', () => {
    arena(60);
    player.ranks['double-shot'] = false;
    player.sp = 1;
    expect(skillRows().some((r) => r.key === 'bolt-flurry')).toBe(false);
  });

  it('Bolt Flurry upgrades Double Shot on Z', () => {
    arena(60);
    player.sp = 1;
    spendSkill('bolt-flurry');
    expect(activeSkill('quick-shot').id).toBe('bolt-flurry');
  });
});

describe('skill upgrades', () => {
  it('are offered only once their base skill is learned', () => {
    arena(60);
    player.sp = 1;
    player.ranks['double-shot'] = false;
    expect(skillRows().some((r) => r.key === 'bolt-flurry')).toBe(false);

    player.ranks['double-shot'] = true;
    const row = skillRows().find((r) => r.key === 'bolt-flurry');
    expect(row?.action).toMatch(/^Upgrade/);
  });

  it('take one SP, and replace the base skill on its key', () => {
    arena(60);
    player.ranks['double-shot'] = true;
    player.sp = 1;
    expect(spendSkill('bolt-flurry')).toBe(true); // Double Shot -> Bolt Flurry
    expect(player.ranks['bolt-flurry']).toBe(true);
    expect(player.sp).toBe(0);
    expect(activeSkill('double-shot').id).toBe('bolt-flurry');
  });

  it('never offer ranks in movement skills', () => {
    arena(30);
    player.sp = 1;
    expect(skillRows().some((r) => r.key === 'feather-step' && r.action)).toBe(false);
  });
});

describe('the skill tree', () => {
  /** The skill screen's row for a skill. */
  const row = (key: string) => skillRows().find((r) => r.key === key);


  it('locks Talon Dive until Rush Toss is mastered', () => {
    arena(60);
    player.ranks['rush-toss'] = false;
    expect(row('talon-dive')?.action).toBe('');
    expect(row('talon-dive')?.need).toContain('Rush Toss');

    player.ranks['rush-toss'] = true;
    expect(row('talon-dive')?.action).toMatch(/^Learn/);
  });

  it('offers Ember Rain at the 3rd job, without Crystal Tide', () => {
    arena(30);
    player.ranks['crystal-tide'] = false;
    expect(row('ember-rain')?.action).toMatch(/^Learn/);
  });

  it('locks Cyclone Sweep until Skyward Assault is mastered', () => {
    arena(60);
    player.ranks['rising-arrows'] = true;
    player.ranks['skyward-assault'] = false;
    expect(row('cyclone-sweep')?.action).toBe('');
    expect(row('cyclone-sweep')?.need).toContain('Skyward Assault');

    player.ranks['skyward-assault'] = true;
    expect(row('cyclone-sweep')?.action).toMatch(/^Learn/);
  });

  it('locks Aqua Barrier until Fervor is learned', () => {
    arena(30);
    player.ranks['fervor'] = false;
    expect(row('aqua-barrier')?.action).toBe('');
    expect(row('aqua-barrier')?.need).toContain('Fervor');

    player.ranks['fervor'] = true;
    expect(row('aqua-barrier')?.action).toMatch(/^Learn/);
  });

  it('offers Bolt Flurry as the one upgrade on Z, and none of the retired ones', () => {
    arena(60);
    player.ranks['double-shot'] = true;
    player.sp = 2;
    const offered = skillRows().map((r) => r.key);
    expect(offered).toContain('bolt-flurry');
    expect(offered).not.toContain('RA');

    spendSkill('bolt-flurry');
    expect(activeSkill('quick-shot').id).toBe('bolt-flurry');
    expect(skillRows().filter((r) => r.slot === 'quick-shot')).toHaveLength(1);
  });

  it('offers Skyward Assault as the upgrade on W', () => {
    arena(15);
    player.ranks['rising-arrows'] = true;
    player.ranks['skyward-assault'] = true;
    expect(activeSkill('rising-arrows').id).toBe('skyward-assault');
  });
});

describe('a save from before the skill slugs', () => {
  /** A v4 save, its ranks keyed by the old ids. */
  const oldSave = (): ReturnType<typeof snapshot> => ({ ...snapshot(), v: 4, ranks: { z: true, 'ground-q': true, eb: true } });

  it('keeps the Z base, now Quick Shot (was z)', () => {
    expect(migrate(oldSave()).ranks['quick-shot']).toBe(true);
  });

  it('keeps Rush Toss (was ground-q)', () => {
    expect(migrate(oldSave()).ranks['rush-toss']).toBe(true);
  });

  it('keeps Electric Blitz (was eb)', () => {
    expect(migrate(oldSave()).ranks['electric-blitz']).toBe(true);
  });
});

describe('Twin Echoes (passive)', () => {

  it('doubles the arrows every attack fires, Double Shot and Ember Rain alike', () => {
    arena(20);
    player.ranks['double-shot'] = true;
    expect(shotCount(skillStats('double-shot'))).toBe(2);

    player.ranks['twin-echoes'] = true;
    expect(shotCount(skillStats('double-shot'))).toBe(4);
    expect(shotCount(skillStats('ember-rain'))).toBe(4);
  });
});

describe('equipment', () => {
  beforeEach(() => {
    arena(10);
    player.ranks['double-shot'] = true;
    clearGear();
  });

  it('starts empty, and an empty slot changes nothing', () => {
    expect(gear.weapon).toBeNull();
    expect(gear.armor).toBeNull();
    expect(baseWatt()).toBe(5);
    expect(gearDef()).toBe(0);
  });


  it('a Lv.10 bow is a 6-watt bow: its watt is your attack', () => {
    expect(equip(gearFor('weapon', 10))).toBe(true);
    wear(0); // worn from the grid, it is your attack
    expect(baseWatt()).toBeCloseTo(6.57, 2);
    expect(player.war).toBeCloseTo(65.65, 1); // the bow's watt × 10 DEX

    dummy(140);
    game.dmgNums.length = 0;
    tap('z'); // TOSS
    step(12);
    const hit = game.dmgNums[game.dmgNums.length - 1];
    expect(hit.v).toBeGreaterThan(player.war * 0.6 * 0.9); // Double Shot's 60%, less variance
  });

  it('every piece goes into the grid, whatever its level, and nothing goes on', () => {
    expect(equip(gearFor('weapon', 10))).toBe(true);
    expect(gear.weapon).toBeNull(); // pickup no longer auto-equips
    expect(equip(gearFor('weapon', 4))).toBe(true);
    expect(levels()).toEqual([10, 4]);

    expect(equip(gearFor('armor', 20))).toBe(true);
    expect(levels()).toEqual([10, 4, 20]);
  });

  it('wearing a piece swaps what you had on into the grid; taking it off puts it back', () => {
    equip(gearFor('weapon', 10));
    equip(gearFor('weapon', 20)); // the grid: [Lv.10, Lv.20]
    expect(wear(0)).toBe(true);
    expect(gear.weapon?.lvl).toBe(10);
    expect(levels()).toEqual([20]); // the Lv.10 bow left the grid, the Lv.20 took its place

    expect(unequip('weapon')).toBe(true);
    expect(gear.weapon).toBeNull();
    expect(levels()).toEqual([20, 10]);
  });

  it('with the grid full, the next piece is left where it lies', () => {
    while (inventory.length < SLOTS) inventory.push({ what: 'gear', gear: gearFor('armor', 1) });
    expect(equip(gearFor('weapon', 3))).toBe(false);
    expect(inventory).toHaveLength(SLOTS);
  });

  it('taking a piece off into a full grid says so, and it stays on', () => {
    equip(gearFor('weapon', 10));
    wear(0); // put it on, so the grid's first slot is the one it came from
    while (inventory.length < SLOTS) inventory.push({ what: 'gear', gear: gearFor('armor', 1) });
    expect(unequip('weapon')).toBe(false);
    expect(gear.weapon?.lvl).toBe(10);
  });

  it('in the Esc menu, Z opens a piece\'s menu: it goes on, then goes', () => {
    equip(gearFor('weapon', 20));
    equip(gearFor('weapon', 7)); // into the grid's second slot, above the Lv.20
    tap('escape');
    game.pause!.page = 'inventory';
    game.pause!.row = WORN_SLOTS + 1; // the grid's second slot, the Lv.7 bow

    tap('z'); // the menu opens over the slot; nothing happens yet
    expect(game.pause!.menu?.slot).toBe(WORN_SLOTS + 1);
    tap('z'); // its first option is EQUIP
    expect(gear.weapon?.lvl).toBe(7);
    expect(levels(0)).toBe(20); // the Lv.20 bow took its slot back

    tap('z'); // the menu over the grid's first slot, now holding the Lv.20
    expect(game.pause!.menu?.slot).toBe(WORN_SLOTS);
    tap('down'); // down past EQUIP to TOSS
    tap('z');
    expect(inventory).toHaveLength(0);
    expect(gear.weapon?.lvl).toBe(7);
    expect(game.pause).toBeTruthy();
    tap('escape');
  });

  it('armor takes a flat DEF off each hit', () => {
    expect(equip(gearFor('armor', 30))).toBe(true);
    wear(0);
    expect(gearDef()).toBeCloseTo(21, 0); // 4 × 300 at Lv.30, not the 35% it used to be
    player.invuln = 0;
    hurtPlayer(100, undefined, player.level);
    expect(player.hp).toBe(player.hpMax - 79);
  });

  describe('drops', () => {
    /** Kill the same enemy over and over until it leaves gear behind. */
    function killUntilGearDrops(): Mob {
      step(1); // one frame on this floor first: gear left from an earlier floor is cleared on the first frame
      const m = dummy(100);
      for (let i = 0; i < 80 && gearDrops.length === 0; i++) {
        m.dead = false;
        killMob(m);
        m.hp = 1e6;
      }
      return m;
    }
    /** The same, for an enemy you've already placed. */
    function killUntilGearDropsFrom(m: Mob): void {
      for (let i = 0; i < 80 && gearDrops.length === 0; i++) {
        m.dead = false;
        killMob(m);
        m.hp = 1e6;
      }
    }

    it('an enemy can leave its own trophy where it fell', () => {
      killUntilGearDrops();
      expect(gearDrops.length).toBeGreaterThan(0);
      expect(gearDrops[0].item.what).toBe('trophy');
      expect(gearDrops[0].item.trophy).toBe('Blue Shell'); // the Garden Snail's (see MOB_TYPES)
      expect(gearDrops[0].item.count).toBe(1);
    });

    it('the table rolls a trophy and both gear slots, each on its own', () => {
      expect(dropTable(dummy(100))).toEqual({ trophy: P.TROPHY_CHANCE, weapon: P.GEAR_CHANCE, armor: P.GEAR_CHANCE });
      const m = dummy(100);
      m.type = { ...m.type, drops: { weapon: 1 } }; // a mob generous with its weapons
      expect(dropTable(m)).toEqual({ trophy: P.TROPHY_CHANCE, weapon: 1, armor: P.GEAR_CHANCE });
    });

    it('one kill can drop all three', () => {
      gearDrops.length = 0;
      const m = dummy(100);
      m.type = { ...m.type, drops: { trophy: 1, weapon: 1, armor: 1 } };
      killMob(m);
      expect(gearDrops).toHaveLength(3);
      const items = gearDrops.map((d) => d.item);
      expect(items.some((i) => i.what === 'trophy' && i.trophy === 'Blue Shell')).toBe(true);
      // the gear is made for the level of the enemy it came off
      expect(items.some((i) => i.what === 'gear' && i.gear.kind === 'weapon' && i.gear.lvl === m.level)).toBe(true);
      expect(items.some((i) => i.what === 'gear' && i.gear.kind === 'armor' && i.gear.lvl === m.level)).toBe(true);
    });

    it('a piece dropped in mid-air falls and lands on the floor', () => {
      step(1); // (gear from an earlier floor clears on the first frame)
      const m = dummy(100);
      m.y -= 60; // a flying enemy, well above the floor
      killUntilGearDropsFrom(m);
      const drop = gearDrops[0];
      step(60);
      expect(drop.landed).toBe(true);
      expect(drop.y).toBe(ground().y - 4);
    });

    it('walking over it leaves it lying; X picks it up', () => {
      killUntilGearDrops();
      const drop = gearDrops[0];
      player.x = drop.x;
      player.y = drop.y - player.h;
      player.onGround = true;
      step(1);
      expect(gear.weapon).toBeNull(); // it lies there until you pick it up

      tap('x');
      expect(inventory).toHaveLength(1); // it goes into the grid, not onto you
      expect(inventory[0].what).toBe('trophy');
      expect(gearDrops).toHaveLength(0);
    });

    it('two of the same trophy share one slot, up to 99', () => {
      addTrophy('Blue Shell', 3);
      addTrophy('Blue Shell', 2);
      expect(inventory).toHaveLength(1); // one slot for the stack
      expect(trophyCount('Blue Shell')).toBe(5);
      addTrophy('Blue Shell', 95);
      expect(trophyCount('Blue Shell')).toBe(99); // CARRY_MAX
      addTrophy('Green Shell');
      expect(inventory).toHaveLength(2); // a different trophy takes its own slot
    });

    it('gear left lying is gone once you leave the floor', () => {
      killUntilGearDrops();
      expect(gearDrops.length).toBeGreaterThan(0);
      gotoPlace(climb(3));
      step(1);
      expect(gearDrops).toHaveLength(0);
    });
  });

  describe('saving', () => {
    beforeEach(() => { vi.stubGlobal('localStorage', memoryStorage()); });
    afterEach(() => {
      clearSave();
      clearGear();
      vi.unstubAllGlobals();
    });

    it('your gear and your inventory survive a reload', () => {
      equip(gearFor('weapon', 20));
      wear(0);
      equip(gearFor('armor', 34));
      wear(0);
      equip(gearFor('weapon', 7)); // a spare, left in the grid
      save();
      clearGear();
      load();
      expect(gear.weapon?.name).toBe(gearFor('weapon', 20).name);
      expect(gear.armor?.lvl).toBe(34);
      expect(inventory).toEqual([{ what: 'gear', gear: gearFor('weapon', 7) }]);
    });
  });
});

describe('saving and loading', () => {
  beforeEach(() => { vi.stubGlobal('localStorage', memoryStorage()); });
  afterEach(() => {
    clearSave();
    vi.unstubAllGlobals();
  });

  it('a save keeps your level, EXP, points, stats, skill ranks and town', () => {
    arena(35);
    gotoPlace({ town: 'mossgate' });
    player.exp = 123;
    player.ap = 7;
    player.sp = 2;
    player.stats.dex = 9;
    player.ranks['double-shot'] = true;
    player.ranks['rising-arrows'] = true;
    player.ranks['crystal-tide'] = true;
    save();
    const saved = JSON.stringify(snapshot());

    arena(1);
    player.ap = 0;
    player.sp = 0;
    player.ranks['rising-arrows'] = false;
    player.ranks['crystal-tide'] = false;
    const place = load();
    expect(samePlace(place, { town: 'mossgate' })).toBe(true);
    // (after arena(1) the current town differs, so compare as if you were in Mossgate)
    expect(JSON.stringify({ ...snapshot(), town: 'mossgate' })).toBe(saved);
  });

  it('you resume in the latest town: the town itself, or the start of the path you were on', () => {
    expect(lastTown({ town: 'mossgate' })).toBe('mossgate');
    expect(lastTown({ path: 'meadows', floor: 5 })).toBe('driftwood');
    expect(lastTown({ path: 'shore', floor: 2 })).toBe('saltwick');
  });

  it('a save made on a path resumes in the town the path starts from', () => {
    arena(1);
    gotoPlace({ path: 'meadows', floor: 3 });
    save();
    gotoPlace(START);
    expect(samePlace(load(), { town: 'driftwood' })).toBe(true);
  });

  it('a save in a town gone from the map resumes at the start', () => {
    arena(1);
    localStorage.setItem('archer-game:save', JSON.stringify({ ...snapshot(), town: 'atlantis' }));
    expect(samePlace(load(), START)).toBe(true);
  });

  it('loading works out your derived stats again', () => {
    arena(35);
    save();
    arena(1);
    load();
    expect(player.hp).toBe(player.hpMax);
    expect(player.level).toBe(35);
    expect(player.war).toBe(50); // a bare 5-watt bow × 10 DEX, rebuilt from the loaded level
  });

  it('a corrupt save is ignored', () => {
    expect(apply('junk')).toBe(null);
  });

  it('an older save is upgraded and keeps its progress', () => {
    const old = { v: 2, level: 50, exp: 10, ap: 3, sp: 2, stats: { dex: 9 }, ranks: { Z: 1 }, town: 'mossgate' };
    expect(apply(old)).not.toBe(null);
    expect(player.level).toBe(50);
    expect(player.ap).toBe(3);
    expect(player.ranks['double-shot']).toBe(true);
  });

  it('out-of-range values are clamped', () => {
    apply({ v: 4, level: 1e9, exp: -5, ap: 'x', sp: 3, stats: { dex: -2 }, ranks: { Z: 99, RA: 1, EB: 1 }, town: 0 });
    expect(player.level).toBe(100);
    expect(player.exp).toBe(0);
    expect(player.ap).toBe(0);
    expect(player.stats.dex).toBe(0);
    expect(player.ranks['double-shot']).toBe(true);
    expect(player.ranks['electric-blitz']).toBeTruthy();
  });

  it('a reset forgets the save', () => {
    arena(1);
    save();
    clearSave();
    expect(hasSave()).toBe(false);
    expect(samePlace(load(), START)).toBe(true);
  });
});

describe('enemy levels and EXP', () => {
  function snailExp(floor: number, playerLevel: number): number {
    arena(playerLevel);
    gotoPlace(climb(floor));
    game.mobs = [];
    spawnMob({ x: 100, y: ground().y, types: ['Garden Snail'] } as never, SNAIL);
    return game.mobs[0].exp;
  }
  it('an enemy\'s EXP comes from its floor, not your level', () => {
    expect(snailExp(3, 1)).toBe(snailExp(3, 40));
  });

  it('the same enemy is worth the same on every floor it appears on', () => {
    expect(snailExp(8, 5)).toBe(snailExp(2, 5));
  });

  it('higher-level enemies are worth more, and an enemy\'s EXP multiplier scales its reward', () => {
    expect(mobExp(20)).toBeGreaterThan(mobExp(10));
    expect(Math.abs(mobExp(5, 10) - mobExp(5) * 10)).toBeLessThanOrEqual(10);
  });

  it('a spawned enemy has its own level and HP, whatever your level', () => {
    arena(1);
    gotoPlace(climb(3)); // Beach 2
    spawnMob(game.floor.spawns[0], SNAIL);
    const first = game.mobs[game.mobs.length - 1];
    expect(first.level).toBe(SNAIL.lvl);
    expect(first.exp).toBe(mobExp(SNAIL.lvl));

    player.level = 40;
    spawnMob(game.floor.spawns[0], SNAIL);
    expect(game.mobs[game.mobs.length - 1].hpMax).toBe(first.hpMax);
  });

});

describe('stats', () => {
  it('attack grows with your weapon\'s watt, not your level', () => {
    arena(1);
    clearGear();
    const plain = player.war; // a bare 5-watt bow × 10 DEX
    equip(gearFor('weapon', 40));
    wear(0);
    expect(player.war).toBeGreaterThan(plain);
    expect(player.war).toBeCloseTo(16.27 * 10, 0); // a Lv.40 bow's watt × 10 DEX
  });

  it('each DEX point adds one watt of attack, at any level', () => {
    arena(40);
    clearGear();
    const base = player.war; // a bare 5-watt bow × 10 DEX
    player.stats.dex = 10;
    recalcStats();
    expect(STAT_GAIN.dex).toBe(1);
    expect(player.war / base).toBeCloseTo(2, 9); // the same bow now × 20 DEX
  });

  it('each VIT point is +5% max HP', () => {
    arena(1);
    const base = player.hpMax;
    player.stats.vit = 1;
    recalcStats();
    expect(player.hpMax).toBe(Math.round(base * 1.05));
  });

  it('spending an AP dings', () => {
    arena(1);
    const ding = vi.spyOn(sfx, 'statUp');
    player.ap = 1;
    spendStat('dex');
    expect(ding).toHaveBeenCalledTimes(1);
    ding.mockRestore();
  });

  it('with no AP to spend, nothing dings', () => {
    arena(1);
    const ding = vi.spyOn(sfx, 'statUp');
    player.ap = 0;
    spendStat('dex');
    expect(ding).not.toHaveBeenCalled();
    ding.mockRestore();
  });
});

describe('jobs and the Sage', () => {
  /** A 1st-job archer at the given level. */
  function archerAt(level: number): void {
    arena(level);
    player.job = JOBS[0];
    recalcStats();
  }

  it('below Lv.10 the Sage sends you away, and 2nd job skills are not yours yet', () => {
    archerAt(9);
    visitSage();
    expect(confirmUi.open).toBe(false);
    expect(player.job.job).toBe(1);
    player.ranks['nimble'] = false;
    expect(skillStatus('nimble').label).toBe('SEE THE SAGE');
  });

  it('at Lv.10, 2nd job skills say to see the Sage, and he offers the 2nd job', () => {
    archerAt(10);
    player.ranks['nimble'] = false;
    expect(skillStatus('nimble').label).toBe('SEE THE SAGE');
    visitSage();
    expect(confirmUi.open).toBe(true);
    expect(confirmUi.yes).toBe(true);
  });

  it('taking the 2nd job unlocks its skills and adds 100 HP and MP', () => {
    archerAt(10);
    player.ranks['nimble'] = false;
    const hp = player.hpMax, mp = player.mpMax;
    visitSage();
    confirmUi.open = false;
    confirmUi.onYes();
    expect(player.job.job).toBe(2);
    expect(player.hpMax).toBe(hp + 100);
    expect(player.mpMax).toBe(mp + 100);
    expect(skillStatus('nimble').label).not.toBe('SEE THE SAGE');
  });



  it('by the 4th job the bonus is +400 in all, and there is no job after it', () => {
    archerAt(60);
    advanceJob();
    advanceJob();
    advanceJob();
    expect(player.job.job).toBe(4);
    expect(player.job.hpmp).toBe(400);
    expect(nextJob()).toBeFalsy();
    expect(canAdvance()).toBe(false);
  });

  describe('saved jobs', () => {
    function fourthJobSave(): ReturnType<typeof snapshot> {
      archerAt(60);
      advanceJob();
      advanceJob();
      advanceJob();
      const saved = snapshot();
      archerAt(60);
      return saved;
    }

    it('your job is saved', () => {
      apply(fourthJobSave());
      expect(player.job.job).toBe(4);
    });

    it('a saved job never runs ahead of its level', () => {
      apply({ ...fourthJobSave(), job: 4, level: 20 });
      expect(player.job.job).toBe(2);
    });

    it('a save without a job starts at the 1st', () => {
      apply({ ...fourthJobSave(), job: undefined });
      expect(player.job.job).toBe(1);
    });
  });
});
