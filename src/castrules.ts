import { P, SKILLS } from './config';
import { player } from './state';
import { heldDir } from './move';
import { passiveBonus } from './progress';
import type { SkillKey } from './types';

/** Attack speed: 1, or more with Haste (+N%: 1 + N). Every timing inside an
 *  attack divides by it (use time, recovery, windups, the toss, the shoot
 *  animation's frames), so the whole attack plays faster in proportion. */
export const atkSpeed = (): number => 1 + passiveBonus('haste');

/** Skills Haste leaves alone: Feather Step is movement, not an attack. */
const NO_HASTE = new Set<SkillKey>(['feather-step']);
/** A skill's own attack speed: atkSpeed, or 1 for the ones Haste leaves alone. */
const speedOf = (kind: SkillKey): number => (NO_HASTE.has(kind) ? 1 : atkSpeed());

/** A skill's use time, shortened by Haste (see atkSpeed). */
export const useTime = (kind: SkillKey): number => (SKILLS[kind].use ?? P.USE_TIME) / speedOf(kind);

/** Recovery after the animation ends: movement frees up at useT's end, a new
 *  skill waits out this delay. Links skip it (see cast). Attack speed (Haste)
 *  shortens it, the same way it shortens the use time. */
export const delayTime = (kind: SkillKey): number => (SKILLS[kind].delay ?? P.DELAY_TIME) / speedOf(kind);

/** Skills that pin you in place for their whole cast (gravity and all),
 *  rather than only locking out movement input. */
export const FREEZE_CAST = new Set<SkillKey>(['trefoil-tempest']);

/** The rushes: Double Shot chains off them (see skills.gate), and each one
 *  ends with a toss (see rush.strike). */
export const RUSHES = new Set<SkillKey>(['rush-toss', 'electric-blitz', 'talon-dive']);

/** The time a rush commits the player: its slide (the skill's use time) plus
 *  the toss that ends it, which is a phase of the move rather than of the
 *  recovery. Every other skill's cast is just its use time. */
export const castTime = (kind: SkillKey): number =>
  useTime(kind) + (RUSHES.has(kind) ? tossTime() : 0);

/** The toss that ends a rush, shortened by Haste (see atkSpeed). */
export const tossTime = (): number => P.TOSS_T / atkSpeed();

/** Whether a Q attack is underway: its use time is the slide and its toss (the
 *  Blitz's build, the Dive's coil, plunge and landing roll), and she keeps her
 *  footing through all of it, so a hit lands without bumping her off line. */
export const qAttack = (): boolean =>
  player.casting.key !== null && RUSHES.has(player.casting.key) && player.casting.useT > 0;

/** Whether a rush (or the Talon Dive that borrows its pose) is still in its
 *  slide-and-strike phase, holding back links pressed during it. This is a
 *  gameplay window, not the animation: the rush pose plays on through the toss
 *  (see castTime), but a link fires once the strike has landed. */
export const rushHolding = (): boolean => {
  if (player.castT <= 0) return false;
  // the Talon Dive holds them through the coil, the plunge and the landing
  // roll: a follow-up pressed during it fires once the roll's strike lands
  if (player.cast === 'dive') return player.diving || player.rush.t > 0 || !player.onGround;
  // the ground rush holds them through its slide and the toss that ends it, so
  // the window tracks the skill's use time (see castTime), not a fixed number
  return player.cast === 'rush'
    && player.castTotal - player.castT < castTime(player.casting.key ?? 'rush-toss');
};

/** Whether a skill sitting on the input buffer follows the stick while it
 *  waits. A W skill chained off a Q is the exception: it is the same move as
 *  the rush's toss, so it keeps the direction the rush was travelling. */
export const aimsAfresh = (key: SkillKey): boolean =>
  !((player.cast === 'rush' || player.cast === 'dive') && SKILLS[key].key === 'w');

/** The direction a skill sitting on the input buffer goes in: the way you're
 *  holding, or the way you're facing if you're not holding a direction. A W
 *  skill chained off a Q keeps the Q's direction (see aimsAfresh). */
export const aimDir = (key: SkillKey): -1 | 1 =>
  aimsAfresh(key) ? (heldDir() || player.face) : player.face;


/** Movement skills a rope/ladder grab cuts short: grabbing the climb is the
 *  next move, so it doesn't wait out the Feather Step's use time the way an attack's
 *  animation would. (Jump already frees you — see move.climb.) */
export const GRAB_THROUGH = new Set<SkillKey>(['feather-step']);

/** Whether a climbable can be grabbed right now: out of any use time, or in
 *  one belonging to a movement skill. */
export const grabCancels = (): boolean =>
  player.casting.useT <= 0 || (player.casting.key !== null && GRAB_THROUGH.has(player.casting.key));

/** Keys with an air form that is its own skill (its own row, stats and
 *  cooldown): Q (Talon Dive), W (Cyclone Sweep), E (Ember Rain). */
export const AIR_FORM: Partial<Record<SkillKey, SkillKey>> = { 'rush-toss': 'talon-dive', 'rising-arrows': 'cyclone-sweep', 'crystal-tide': 'ember-rain' };

/** The cooldown slot a key uses right now: its air form's ("E.air") in the
 *  air, else its own. (Skyward Assault is W's ground-only upgrade: W in the air
 *  is always Cyclone Sweep, on the W.air slot.) */
export function cdSlot(key: SkillKey, airborne = !player.onGround && !player.climb): string {
  return airborne && AIR_FORM[key] ? `${key}.air` : key;
}

/** Aerial skills need real height, not just any airtime: ~2/3 of the default
 *  jump's peak (v²/2g ≈ 35px), so shallow jumps don't trigger the full
 *  aerial combo. */
export const AIR_MIN_H = 1.1 * (2 / 3) * (P.JUMP_V * P.JUMP_V) / (2 * P.GRAVITY);
