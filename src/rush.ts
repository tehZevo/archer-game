import { FX_DUR, P, SKILLS } from './config';
import type { FxKind, RushLook, SkillKey } from './types';
import { game, later, mobBounds, player } from './state';
import { damage, hitbox } from './combat';
import { surfaceBetween, surfaceYAt } from './physics';
import { sfx } from './audio';
import { rank, shotCount } from './progress';
import { alive, fxUnder, setPose } from './skillfx';
import { castTime, rushHolding } from './castrules';

/** The pending Rush Toss strike: armed by the rush, it tosses the carried
 *  enemies once the chain ends (see holdCarry and chainToss). */
let rushStrike: (() => void) | null = null;
/** The way the last slide pushed its carry, so a held carry stays in front. */
let carryFace = 1;

/** Drop a strike left over from an earlier rush, so it can't land later. */
export function clearRushStrike(): void {
  rushStrike = null;
  player.rush.hold = false;
}

/** The skills a held carry chains into: the next ground rush picks it up. */
const CARRIES = new Set<SkillKey>(['rush-toss', 'electric-blitz']);

/**
 * A cast fires while a rush's toss is held. Another ground rush keeps the
 * carry: no pop, no spike, no toss damage (its own slide scoops the enemies
 * up again). Anything else ends the chain, so the toss lands first, and the
 * enemies are airborne for it (Rising Arrows, Skyward Assault).
 */
export function chainToss(kind: SkillKey): void {
  if (!player.rush.hold) return;
  if (CARRIES.has(kind)) clearRushStrike();
  else rushStrike?.();
}

/** A finished slide holds its carry in front of you until the chain's next
 *  move is known: the toss lands at the end of the slide, and its own 0.2s
 *  plays out before the recovery. (A buffered press fires on a later step,
 *  and chainToss settles it then.) */
function holdCarry(): void {
  push(carryFace);
  // The cast's use time is the slide plus the toss (see castTime), so the
  // slide is over once TOSS_T of it is left. A buffered ground rush is the
  // one thing that keeps the carry going: it scoops the enemies up again.
  const chains = player.casting.queued && CARRIES.has(player.casting.queued);
  if (!chains && !rushHolding() && player.casting.useT <= P.TOSS_T) rushStrike?.();
}

/** Start a slide (or the Talon Dive's plunge) that scoops up enemies for `t` seconds. */
export function startSlide(t: number, goal = 0, look: RushLook | null = null, key: SkillKey = 'rush-toss'): void {
  player.rush.t = t;
  player.rush.dist = 0;
  player.rush.goal = goal;
  player.rush.carry = [];
  player.rush.look = look;
  player.rush.scuff = 0;
  player.rush.key = key;
}

/** px between the scuffs a ground rush leaves on the floor. */
const SCUFF_GAP = 12;
/** Leave a fading scuff where the slide has been (Rush Toss: dust and wind;
 *  Electric Blitz: scorch and sparks). */
function scuff(dx: number): void {
  const look = player.rush.look;
  if (!look || !player.onGround) return;
  player.rush.scuff = (player.rush.scuff ?? 0) + dx;
  if (player.rush.scuff < SCUFF_GAP) return;
  player.rush.scuff -= SCUFF_GAP;
  const type = look === 'blitzRush' ? 'blitzTrail' : 'tossTrail';
  game.fx.push({ type, x: player.x, y: player.y + player.h, t: FX_DUR[type], face: Math.sign(player.vx) || player.face });
}

/**
 * Rush Toss slide, on the fixed step (after the player moves): pick up the
 * enemies the slide runs into and push them along in front, and land the
 * strike when the slide ends (time up, slowed down, or left the ground).
 */
export function updateRush(dt: number): void {
  if (player.rush.hold) holdCarry();
  if (player.rush.t <= 0) return;
  player.rush.t -= dt;
  player.rush.dist += Math.abs(player.vx) * dt;
  scuff(Math.abs(player.vx) * dt);
  const face = Math.sign(player.vx) || player.face;
  carryFace = face;
  grab(face, player.rush.key ?? 'rush-toss');
  push(face);
  // the slide covers its fixed distance: contact with an enemy slows you, but
  // the slide keeps going until the distance (or the ground, or the clock) ends
  if (player.rush.dist >= player.rush.goal || player.rush.t <= 0 || Math.abs(player.vx) < 30 || !player.onGround) endRush();
}

/** Scoop up the enemies the slide runs into; the charge hits each one for its
 *  per-skill rush count (Rush Toss once, Electric Blitz twice), doubled by
 *  Twin Echoes, at RUSH_HIT's share of the skill's damage. The count rides
 *  `shotCount`, so each hit is its own application and its own number. */
function grab(face: number, key: SkillKey): void {
  const r = rank(key);
  // the grab reaches a little behind you too, so an enemy you just passed is still scooped up
  const grabX = player.x + face * (P.RUSH_GRAB - P.RUSH_GRAB_BACK) / 2;
  for (const m of hitbox(grabX, player.y + player.h / 2, P.RUSH_GRAB + P.RUSH_GRAB_BACK, 40)) {
    if (player.rush.carry.length >= r.targets) break; // carry only as many as it hits
    if (player.rush.carry.some((c) => c.m === m) || m.training) continue; // (the dummy's bolted down)
    player.rush.carry.push({ m, off: Math.max(10, (m.x - player.x) * face) });
    // a carried enemy can't die mid-carry: its death waits for the strike (see mobai)
    // the scoop lands the skill's own rush hits (Blitz twice), doubled by Twin Echoes
    damage(m, r.dmg * P.RUSH_HIT, { hits: shotCount({ ...r, hits: SKILLS[key].rushHits ?? 1 }) });
  }
}

/** Push the carried enemies along in front of the slide. */
function push(face: number): void {
  player.rush.carry = player.rush.carry.filter((c) => game.mobs.includes(c.m));
  for (const { m, off } of player.rush.carry) {
    const [lo, hi] = mobBounds(m);
    m.x = Math.max(lo, Math.min(hi, player.x + face * off)); m.vx = 0;
    // keep the pushed enemy standing on its own platform's surface at its new
    // x (a slope can rise or drop more than a frame's landing reach)
    const feet = m.y + m.h;
    const s = surfaceBetween(m.x, m.w, feet - 24, feet + 24, null, (p) => p.block === m.spawn?.block);
    if (s && m.airTime <= 0) { m.y = surfaceYAt(s, m.x) - m.h; m.vy = 0; }
  }
}

/** End a Rush Toss slide now; its strike waits on the chain (see holdCarry). */
export function endRush(): void {
  // Rush Toss's streak stays a moment where the slide stopped, fading
  if (player.rush.look === 'tossRush') {
    game.fx.push({ type: 'tossFade', x: player.x, y: player.y + player.h, t: FX_DUR.tossFade, face: carryFace });
  }
  player.rush.t = 0;
  player.rush.look = null;
  player.rush.hold = rushStrike !== null;
}

/**
 * The ground rush (Q on the ground): slide
 * forward, scooping up the enemies in the way and pushing them along; the
 * strike lands when the slide ends: out of time, slowed, or at a platform
 * edge (see updateRush). Electric Blitz is the charged version: a faster,
 * longer slide that spends a banked charge (`blitz`).
 */
export function groundRush(blitz: boolean): void {
  const key: SkillKey = blitz ? 'electric-blitz' : 'rush-toss';
  setPose('rush', castTime(key)); // the pose runs through the toss, not just the slide
  if (blitz) blitzBuild();
  else slide(P.RUSH_SLIDE_V, P.RUSH_MAX, P.RUSH_DIST, key, 'rush', 'tossRush');
}

/** Electric Blitz: she stands while the bolt builds ahead of her, then is
 *  fired along it (unless the cast was cut short meanwhile). */
function blitzBuild(): void {
  player.blitz.charges--;
  player.vx = 0;
  game.fx.push({ type: 'blitzBolt', x: player.x, y: player.y + player.h, t: FX_DUR.blitzBolt, face: player.face });
  later(P.BLITZ_BUILD, () => {
    if (player.cast !== 'rush' || player.castT <= 0 || !player.onGround) return;
    slide(P.BLITZ_SLIDE_V, P.RUSH_MAX, P.BLITZ_DIST, 'electric-blitz', 'rush', 'blitzRush');
  });
}

/** Set up the strike that tosses the carry when the chain ends, and return it. */
function armStrike(key: SkillKey, fx: FxKind = 'rush'): () => void {
  sfx[key === 'electric-blitz' ? 'blitz' : 'rushToss']();
  const face = player.face;
  rushStrike = (): void => {
    clearRushStrike();
    strike(face, fx, key);
  };
  return rushStrike;
}

/** Slide forward at `v` px/s, for at most `t` s or `dist` px, striking (with
 *  burst `fx`) at the end; `look` is the slide's own effect on the archer. */
function slide(v: number, t: number, dist: number, key: SkillKey, fx: FxKind = 'rush', look: RushLook | null = null): void {
  armStrike(key, fx);
  player.vx = player.face * v;
  startSlide(t, dist, look, key);
}

/** The rush's strike: the carried enemies, then the nearest ones ahead. `fx`
 *  is the burst under each target (the dive's landing has its own). `key` is
 *  the skill being cast (Rush Toss or its Electric Blitz upgrade). */
function strike(face: number, fx: FxKind, key: SkillKey): void {
  const r = rank(key);
  const carried = player.rush.carry.map((c) => c.m);
  player.rush.carry = [];
  const cx = player.x + face * 24;
  const near = hitbox(cx, player.y + player.h / 2, 96, 64).filter((m) => !carried.includes(m));
  const tg = alive([...carried, ...near]).slice(0, r.targets);
  // a horn of light erupts under each target (or ahead, if none)
  fxUnder(fx, tg, cx, player.y + player.h, FX_DUR[fx]);
  // the rush carries and hits (a Blitz strikes twice), tossing the targets
  // skyward; it lands as the chain ends, just before the skill that ends it
  alive(tg).forEach((m) => damage(m, r.dmg, { launch: true, hits: shotCount(r) }));
}

/** The Talon Dive's plunge moved `d` px (on the fixed step, after the move).
 *  The dive covers P.RUSH_DIST in all, Rush Toss's own distance: still in
 *  the air as it runs out, it eases off over the last P.DIVE_EASE px, then
 *  the plunge ends and you just drop, with no roll and no toss. */
export function travelDive(d: number): void {
  player.diveDist += d;
  if (player.onGround) return; // landed: the roll covers what's left (landDive)
  const left = P.RUSH_DIST - player.diveDist;
  if (left <= 0) {
    player.diving = false;
    player.vx *= 0.3; player.vy = Math.min(player.vy, 60); // the plunge spent: fall from here
    return;
  }
  if (left < P.DIVE_EASE) { player.vx *= 0.8; player.vy *= 0.8; }
}

/** The Talon Dive touched down: roll out of it with no pause, a slide of its
 *  own (DIVE_ROLL_*, tuned apart from Rush Toss's) that scoops up and strikes
 *  like the rush, for whatever's left of the dive's P.RUSH_DIST. Its links
 *  fire off the landing roll's strike, not off the coil. */
/** A Gale Stream dodge roll touched down: it just ends, keeping the roll's
 *  sideways momentum to skid out on (no rush slide, no spike, no damage). */
function landRoll(): void {
  player.rolling = false;
}

export function landDive(): void {
  if (!player.diving || !player.onGround) return;
  player.diving = false;
  if (player.rolling) { landRoll(); return; }
  setPose('dive', P.DIVE_ROLL_MAX); // the roll is the tail of the dive's own animation
  slide(P.DIVE_ROLL_V, P.DIVE_ROLL_MAX, Math.max(0, P.RUSH_DIST - player.diveDist), 'rush-toss', 'diveLand');
}
