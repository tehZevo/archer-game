import { game, player } from './state';
import { dpsHit } from './dummydps';
import { killMob } from './combat';
import { dev } from './dev';
import type { Mob, MobType, Status, StatusKind } from './types';

/* ============================================================
   STATUS EFFECTS
   Every mob type carries one element, and its touch sometimes
   inflicts it on you. It is the mob's own, not the floor's: the
   same Beast in two areas does the same thing in both. Your
   attacks do not inflict it.
   - poison: damage every second, a long while
   - burn: heavier damage every second
   - chill: slows movement
   An effect is a single instance: a fresh dose refreshes its timer
   rather than making it bite harder. Poison and burn never take you
   below 1 HP. Your effects show as icons with timers over the HP
   bar; an enemy's as a coloured pip.
   ============================================================ */

export const STATUS: Record<StatusKind, { dur: number; col: string; label: string }> = {
  poison: { dur: 10, col: '#7ad04a', label: 'POISON' },
  burn:   { dur: 10, col: '#ff8a3a', label: 'BURN' },
  chill:  { dur: 3, col: '#8fd8ff', label: 'CHILL' },
};
/** Chance a mob's touch inflicts its element on you. */
export const INFLICT = { mob: 0.35 };
/** Damage per second: of your attack (on enemies), of your max HP (on you). */
export const DOT = { poison: { mob: 0.25, player: 0.02 }, burn: { mob: 0.5, player: 0.04 } };
/** Movement left under a chill (multiplied). */
export const CHILL_SLOW = 0.8;

/** The element a mob's touch carries, its kind's own (see MOB_TYPES). Mobs
 *  without one (most of the roster) return undefined and hit for plain damage. */
export const mobStatus = (t: MobType): StatusKind | undefined => t.status;

type Bearer = { effects?: Status[] };

/** A dose that isn't the kind's usual one (Ember Rain's burn): how long it
 *  lasts and its damage rate (see Status.dot). */
export interface Dose { dur?: number; dot?: number }

/** Start an effect, or refresh the one already running. A longer dose keeps
 *  its time, and a custom rate sticks. */
export function applyStatus(b: Bearer, kind: StatusKind, dose: Dose = {}): void {
  const list = (b.effects ??= []);
  const dur = dose.dur ?? STATUS[kind].dur;
  const s = list.find((e) => e.kind === kind);
  if (s) {
    s.t = Math.max(s.t, dur);
    if (dose.dot !== undefined) s.dot = dose.dot;
  } else list.push({ kind, t: dur, tick: 1, dot: dose.dot });
}

/** Roll the mob's element onto whoever it just hit. A mob with no element
 *  inflicts nothing. */
export function maybeInflict(b: Bearer, chance: number, kind: StatusKind | undefined): void {
  if (kind && Math.random() < chance) applyStatus(b, kind);
}

/** Is this effect running on them right now? */
export const hasStatus = (b: Bearer, kind: StatusKind): boolean => !!b.effects?.some((e) => e.kind === kind);

/** Movement multiplier from chill (1 = unslowed). */
export const slowFactor = (b: Bearer): number => (hasStatus(b, 'chill') ? CHILL_SLOW : 1);

const DOT_COL: Partial<Record<StatusKind, string>> = { poison: '#9be86b', burn: '#ffae6b' };

/** Run timers and damage ticks. Call each step for the player and every mob. */
export function updateStatus(b: Bearer, dt: number, mob?: Mob): void {
  if (!b.effects?.length) return;
  for (let i = b.effects.length - 1; i >= 0; i--) {
    const s = b.effects[i];
    s.t -= dt;
    if (s.kind !== 'chill' && (s.tick -= dt) <= 0) {
      s.tick += 1;
      const rate = DOT[s.kind];
      if (mob) {
        // dev 1 damage mode (/): the tick collapses to a single point, like a hit
        const d = dev.oneDamage ? 1 : Math.max(1, Math.round(player.war * (s.dot ?? rate.mob)));
        mob.hp -= d; mob.barT = Math.max(mob.barT, 1);
        if (mob.training) dpsHit(mob, d);
        if (!dev.oneDamage) game.dmgNums.push({ x: mob.x, y: mob.y - 8, v: d, t: 0.8, crit: false, vy: -12, col: DOT_COL[s.kind]! });
        if (mob.hp <= 0) { killMob(mob); return; }
      } else {
        const d = Math.min(Math.max(0, player.hp - 1), Math.max(1, Math.round(player.hpMax * rate.player)));
        if (d > 0) {
          player.hp -= d;
          game.dmgNums.push({ x: player.x, y: player.y - 14, v: d, t: 0.8, crit: false, vy: -12, col: DOT_COL[s.kind]! });
        }
      }
    }
    if (s.t <= 0) b.effects.splice(i, 1);
  }
}

export function clearStatus(b: Bearer): void { if (b.effects) b.effects.length = 0; }
