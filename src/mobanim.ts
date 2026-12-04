import type { Mob } from './types';

/** Mob.anim counts up this many units a second (mobai.ts). */
export const ANIM_RATE = 6;

/** Frames a second of an enemy's idle (its 4-frame stand-still loop). */
export const IDLE_FPS = 4;

/** A walker this slow is standing still. */
export const STANDING_VX = 5;

/** Is this enemy idling: a walker standing still (fliers always flap)? */
export const idling = (m: Pick<Mob, 'fly' | 'vx'>): boolean => !m.fly && Math.abs(m.vx) < STANDING_VX;

/** Which frame of an enemy to draw: `i` into its walk/flap cycle of `n` at
 *  `fps`, or (`idle`) into its idle loop of `idleN` frames. Walkers step
 *  only while moving: standing, they play their idle, or without one hold
 *  the stride they stopped on (mobai.ts stops their walk clock). Stunned,
 *  they hold frame 0. */
export function mobFrame(m: Pick<Mob, 'anim' | 'idleT' | 'fly' | 'vx' | 'stun'>, n: number, fps: number, idleN = 0): { idle: boolean; i: number } {
  if (m.stun > 0) return { idle: false, i: 0 };
  if (idling(m) && idleN) return { idle: true, i: Math.floor(m.idleT * IDLE_FPS) % idleN };
  return { idle: false, i: Math.floor((m.anim / ANIM_RATE) * fps) % n };
}
