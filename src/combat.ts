import { expMult } from './cheer';
import { dpsHit } from './dummydps';
import { bump } from './achievements';
import { sfx } from './audio';
import { ELITE, P } from './config';
import { dev } from './dev';
import { localKill } from './boost';
import { dropGear } from './gear';
import { dropCoins } from './economy';
import { game, gainExp, gotoPlace, later, player } from './state';
import { FEED_GAIN, feedMsg } from './feed';
import { lastTown } from './world';
import { fervorMax, isLearned, passiveBonus } from './progress';
import { BOSS, bossDown } from './boss';
import { addCorpse } from './deaths';
import { questKill } from './quests';
import { clearStatus, hasStatus } from './status';
import type { DamageOpts, DmgNum, Mob, ShotSprite } from './types';
import { closeLinks } from './links';
import { carried } from './mobai';
import { showHurtbox } from './hitboxes';

const rand = (a: number, b: number): number => a + Math.random() * (b - a);

/** The Aqua Barrier passive only holds while you carry more than AQUA_FERVOR stacks. */
export const bubbleUp = (): boolean => isLearned('aqua-barrier') && game.player.fervor > P.AQUA_FERVOR;
/** Base 15% crit, raised 2% a point by WIS and 1% a stack by Fervor. */
export const CRIT_PER_POINT = 0.02;
const rawCrit = (stacks = game.player.fervor): number =>
  0.15 + game.player.stats.wis * CRIT_PER_POINT + stacks * P.FERVOR_CRIT;
export const critChance = (stacks?: number): number => Math.min(1, rawCrit(stacks));
/** Crit chance past 100%: every 1% over turns into 1% more crit damage. */
export const critOverflow = (stacks?: number): number => Math.max(0, rawCrit(stacks) - 1);
/** Crits hit for 2x, plus whatever crit chance spilled past the cap. */
export const CRIT_BASE = 2;
export const critMult = (stacks?: number): number => CRIT_BASE + critOverflow(stacks);
/** Built-in damage bonus every attack gets. */
export const passiveDmg = (): number => 1.0;
/** Twin Echoes doubles your arrows (see shotCount) at the cost of per-hit
 *  damage: each arrow deals 60%, so total damage rises from 100% to ~120%. */
export const twinEchoMult = (): number => passiveBonus('twin-echoes') > 0 ? 0.6 : 1;

/* ---- The damage pipeline, in three parts (see damage()). ---- */

/** (1) Base attack: the weapon's watt × your DEX (see recalcStats). This is
 *  the "attack" the whole build raises; gear is the watt, not a bonus. */
export const baseAttack = (): number => game.player.war;

/** (2) Modifiers: multiplicative buffs stacked on base attack — passives
 *  (Twin Echoes). Crit (which Fervor feeds), variance and the
 *  airborne bonus are per-hit and applied in damage(), not here. */
export const damageModifiers = (): number => passiveDmg() * twinEchoMult();

/** (3) Applied damage, before the target's defense: base attack × modifiers ×
 *  the attack skill's own multiplier (mult, e.g. Double Shot's 120%). */
export const appliedDamage = (mult: number): number => baseAttack() * damageModifiers() * mult;

/** Level-based miss rate: each level the target stands above the attacker
 *  adds 5% to the chance of missing it, with no cap (20 levels up, it always
 *  misses), and the same in reverse. Applies to the archer's shots and to
 *  the mobs' contact hits alike. */
export const missChance = (attackerLvl: number, targetLvl: number): number =>
  Math.max(0, Math.min(1, 0.05 * (targetLvl - attackerLvl)));

/** Seconds the enemy HP bar stays up after a hit. */
export const BAR_SHOW = 4;

/** Seconds an enemy flinches per hit of a cast (a 4-hit cast holds it four
 *  times as long); and the longest a death can wait on an attack's remaining hits. */
export const HITSTUN = 0.35, DYING_MAX = 0.6;
/** px an enemy is knocked back when a hit puts it into hitstun (a quarter
 *  tile: #1181's half tile, playtested down to half speed): hits inside the
 *  stun don't move it, and once the stun ends the next hit knocks it back
 *  again (see applyHit). Bosses shrug it off. */
export const KNOCKBACK = 4;
/** px/s a midair enemy pops up when struck: it cancels the fall and keeps the
 *  enemy in the air for the aerial follow-up. */
export const HIT_FLOAT_VY = -60;
/** px/s a launcher pops the enemy up at. */
export const LAUNCH_VY = -243;
/** Brief i-frames a missed attack grants (see the miss branch of damage). */
export const MISS_IFRAMES = 0.35;

/** Fervor a link builds on first contact with `target`: 2 on a burning
 *  enemy with Kindling learned, else 1. */
const fervorGain = (target: Mob): number =>
  isLearned('kindling') && hasStatus(target, 'burn') ? 2 : 1;

/** A link's first contact with an enemy (hit or miss) adds its Fervor stacks
 *  and restarts the fade timer. */
function landFervor(target: Mob): void {
  const p = game.player;
  if (!p.fervorPending) return;
  p.fervorPending = false;
  p.fervor = Math.min(fervorMax(), p.fervor + fervorGain(target));
  p.fervorT = P.FERVOR_T;
}

/** Lock an enemy in hitstun for at least `secs`; a longer lockout already
 *  running is kept. */
function flinch(target: Mob, secs: number): void {
  if ((target.hurt ?? 0) >= secs) return;
  target.hurt = secs;
  target.hurtMax = secs;
}

export function damage(target: Mob, mult: number, opts: DamageOpts = {}): void {
  landFervor(target);
  // the higher-level target dodges more (see missChance); the training dummy
  // always matches your level, so it never dodges
  if (target.training) target.level = game.player.level;
  else target.aggro = true;
  // A cast's hits (its own, doubled by Twin Echoes — see shotCount) land one
  // per NUM_GAP, the way its numbers always have. Spreading the hits over
  // frames is what lets an airborne enemy take a separate pop from each of
  // them (see applyHit), so a four-hit sweep lifts it in four visible steps.
  const hits = opts.hits ?? 1;
  for (let h = 0; h < hits; h++) {
    const last = h === hits - 1;
    later(h * NUM_GAP, () => {
      applyHit(target, mult, opts, h);
      // The mob dies once the last of them lands. One the rush is carrying
      // stays on its feet, riding along, until the carry ends (see mobai).
      if (!last || target.hp > 0) return;
      if (carried(target)) target.dying = DYING_MAX;
      else killMob(target);
    });
  }
}

/** One of a cast's hits: rolls its own dodge, variance and crit, and throws up
 *  its number on line `k` of the cast's stack. It holds the enemy in hitstun
 *  for HITSTUN per hit the cast has left, so a cast's lockout scales with its
 *  hit count. */
function applyHit(target: Mob, mult: number, opts: DamageOpts, k: number): void {
  if (Math.random() < missChance(game.player.level, target.level)) {
    // the MISS rides the same floating-number treatment as a hit
    game.dmgNums.push(stackedNum(target, 0, false, 'MISS', k));
    // and it buys a moment of safety: the same i-frames a hit would grant,
    // without the flashing sprite (the shot is spent, you're not re-hit)
    game.player.invuln = Math.max(game.player.invuln, MISS_IFRAMES);
    game.player.invulnQuiet = true;
    return;
  }
  const stunLeft = HITSTUN * ((opts.hits ?? 1) - k);
  // the weapon in hand multiplies everything the bow fires (see baseAttack)
  let dmg = appliedDamage(mult) * rand(0.7, 1);
  const crit = Math.random() < critChance(opts.fervor);
  if (crit) dmg *= critMult(opts.fervor);
  if (opts.airborne && airborne(target)) dmg *= 1.30;  // Rush Toss airborne bonus
  // dev 1 damage mode (/): every hit collapses to a single point
  dmg = dev.oneDamage ? 1 : Math.round(dmg);
  target.hp -= dmg;
  target.hitFlash = 0.14;
  target.barT = BAR_SHOW;
  // every hit's number comes with its own hit sound, in this enemy's voice
  // (4 hits, 4 sounds; allow() caps a crowd's worth landing at once), but the
  // cast's spark rides its first hit only
  sfx.mobHit(target.name, { x: target.x, y: target.y + target.h });
  const bang = k === 0;
  if (target.training) {
    // it shows the hit and its number, then shrugs it off: no knock, no death
    target.hp = target.hpMax; flinch(target, stunLeft);
    dpsHit(target, dmg);
    if (bang && !opts.noFx) game.fx.push({ type: opts.fx ?? (crit ? 'crit' : 'hit'), x: target.x, y: target.y + target.h / 2, t: 0.24, face: -game.player.face });
    if (!dev.oneDamage) game.dmgNums.push(stackedNum(target, dmg, crit, undefined, k)); // (1 damage mode hides them: every one reads 1)
    return;
  }
  target.aggro = true;
  const fresh = (target.hurt ?? 0) <= 0; // not in hitstun yet: this hit starts it
  flinch(target, stunLeft);
  // The hit that puts an enemy into hitstun knocks it back half a tile; hits
  // inside the stun don't move it, and once the stun ends the next hit knocks
  // it back again. Bosses shrug it off.
  if (fresh && !target.boss) target.x += (Math.sign(target.x - player.x) || player.face) * KNOCKBACK;
  if (bang && !opts.noFx) {
    const hx = target.x + rand(-4, 4), hy = target.y + target.h / 2 + rand(-4, 4);
    game.fx.push({ type: opts.fx ?? (crit ? 'crit' : 'hit'), x: hx, y: hy, t: opts.fx === 'stunHit' ? 0.3 : crit && !opts.fx ? 0.28 : 0.24, face: -game.player.face }); // streaks point back at the shooter
  }
  if (!dev.oneDamage) game.dmgNums.push(stackedNum(target, dmg, crit, undefined, k)); // (1 damage mode hides them: every one reads 1)
  if (opts.stun) target.stun = Math.max(target.stun, 2.0);
  // A launcher pops the enemy straight up: cancel its horizontal drift so it
  // rises in place (and is there for the aerial follow-up). The enemy stays
  // airborne until it lands, so airTime is a flag rather than a countdown.
  // The launch is the cast's, not each hit's: the first beat puts the enemy in
  // the air, and the beats after it pop it like the midair hits they are.
  if (opts.launch && k === 0) { target.airTime = Infinity; target.vx = 0; target.vy = LAUNCH_VY; }
  // Struck midair (and not relaunched): cancel the fall and its drift with a
  // small pop, so the exchange keeps the enemy in place rather than beating it
  // earthward. Take the stronger of the two upward speeds, so a pop landing
  // while the launch's own rise is still going doesn't cut it short.
  else if (target.airTime > 0) { target.vx = 0; target.vy = Math.min(target.vy, HIT_FLOAT_VY); }
}

/** Multi-hit numbers stack: a cast's `hits` numbers stack one line higher each,
 *  and each one goes up as its own hit lands (one per NUM_GAP — see damage), so
 *  a volley reads as a column rising over the enemy. The stack is the cast's
 *  own — the next cast starts again at line 0. There's no height cap. */
export const NUM_GAP = 0.125, NUM_LINE = 11;
/** Each line wobbles up to NUM_JITTER px sideways, and leans NUM_LEAN px per
 *  line toward the way the hit was thrown, so a volley fans out. */
export const NUM_JITTER = 4, NUM_LEAN = 2;
export function stackedNum(m: Mob, v: number, crit: boolean, txt?: string, k = 0): DmgNum {
  // a hash, not Math.random: cosmetic wobble mustn't consume the gameplay RNG
  const h = Math.sin(game.time * 127.1 + k * 311.7 + m.x * 0.73) * 43758.5453;
  const jitter = ((h - Math.floor(h)) * 2 - 1) * NUM_JITTER;
  return {
    // a slow drift (it was 70px/s): fast enough to feel alive, slow enough that
    // a number doesn't rise into the line the next one appears on
    x: m.x + jitter + player.face * NUM_LEAN * k, y: m.y - 8 - k * NUM_LINE, v, t: 1, crit,
    // the hit that owns this number lands on its own beat, so it shows right away
    delay: 0, txt, vy: -12, col: crit ? '#ff4d4d' : '#ffb347',
  };
}

export function killMob(m: Mob): void {
  if (m.dead) return;
  m.dead = true;
  const i = game.mobs.indexOf(m);
  if (i >= 0) game.mobs.splice(i, 1);
  game.kills++;
  bump('kills');
  if (m.elite) bump('elites');
  if (m.boss) bump('bosses');
  localKill(); // shared with the instance: speeds up other players' waves
  addCorpse(m, m.boss ? BOSS.SCALE : m.elite ? ELITE.SCALE : 1); // it dies its own way (deaths.ts)
  sfx.mobDeath(m.name, !!(m.boss || m.elite)); // ...and sounds its own way (mobvoices.ts)
  const exp = Math.round(m.exp * expMult());
  feedMsg(`+${exp} EXP`, { col: FEED_GAIN }); // what the kill paid out, before any level-up it causes
  gainExp(exp);
  dropCoins(m);
  dropGear(m); // a rare piece of gear, scaled to the enemy's level
  if (m.elite) for (let i = 1; i < ELITE.COINS; i++) dropCoins({ ...m, x: m.x + (i % 2 ? 6 : -6) * Math.ceil(i / 2) });
  if (m.boss) bossDown(m, dropCoins);
  questKill(m.name);
}

/**
 * classic MMO attacks are hitbox-based: the rectangle is evaluated instantly and
 * every mob inside it takes damage on that frame. The arrow is a pure visual.
 */
/** The mobs overlapping a box centred on (cx, cy). Reading it is free; the
 *  `.` dev overlay's record of it is what hitbox() adds. */
export const inBox = (cx: number, cy: number, w: number, h: number): Mob[] =>
  game.mobs.filter((m) =>
    m.x + m.w / 2 > cx - w / 2 && m.x - m.w / 2 < cx + w / 2 &&
    m.y + m.h > cy - h / 2 && m.y < cy + h / 2);

export function hitbox(cx: number, cy: number, w: number, h: number): Mob[] {
  showHurtbox(cx, cy, w, h); // the `.` dev overlay shows what a cast covered
  return inBox(cx, cy, w, h);
}

/** Whether a hit treats this enemy as launched: it's up in the air, or it's a
 *  boss. Bosses are never actually launched (`mobai` keeps their airTime at 0),
 *  so without this the aerial kit's targets and the airborne bonus skip them. */
export const airborne = (m: Mob): boolean => m.airTime > 0 || !!m.boss;

export function airborneInBox(cx: number, cy: number, w: number, h: number): Mob[] {
  return hitbox(cx, cy, w, h).filter(airborne);
}

/** Arrows fly straight out horizontally from the bow and stop at `tx`: the
 *  target's x (the hit effect plays there), or the end of the skill's reach
 *  on a whiff, so the arrow never flies past what the cast could hit. */
export function spawnArrow(
  x: number, y: number, tx: number, onHit?: () => void,
  opts: { speed?: number; sprite?: ShotSprite; dir?: number; delay?: number } = {},
): void {
  const dx = tx - x, V = opts.speed ?? P.ARROW_V, dir = opts.dir ?? Math.sign(dx || 1);
  game.shots.push({
    x, y, vx: dir * V, vy: 0, sprite: opts.sprite, onHit, delay: opts.delay,
    t: Math.max(Math.abs(dx) / V, 0.04), // at least a frame on screen
  });
  game.fx.push({ type: 'muzzle', x, y, t: 0.18, face: Math.sign(dx) || 1 });
}

/** Refill her bars and clear the cast/status state a knockout leaves behind. */
function reviveCommon(): void {
  game.player.hp = game.player.hpMax;
  game.player.mp = game.player.mpMax;
  game.player.vx = game.player.vy = 0;
  game.player.climb = null; game.player.climbRush = false;
  game.player.fervor = 0;
  game.player.fervorPending = false;
  closeLinks(); // a respawn starts with no cast to link off
  clearStatus(game.player);
}

export function revive(): void {
  reviveCommon();
  // the last town you climbed from is the save point: warp there, not the
  // floor you fell on
  const town = { town: lastTown(game.floor.place) };
  gotoPlace(town);
}

/** Refill her bars where she fell, leaving her on the spot (dev mode only). */
export function reviveInPlace(): void {
  reviveCommon();
}
