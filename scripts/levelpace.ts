/* ============================================================
   LEVEL PACE ESTIMATE
   Roughly how long levelling takes, for balancing: steps level by level
   through the game's own formulas (damage, enemy HP, EXP) for a player who
   - puts every AP into DEX and always wields the bow of their level,
   - takes each job (and its Z upgrade and passives) the moment it opens,
   - only fires Z, nonstop, always into its full count of targets,
   - fights enemies of their own level (so no misses, and EXP per kill is
     mobExp(level): a level always takes killsToLevel(level) kills),
   - takes average damage (no variance) and average crits,
   - has no downtime: no walking, deaths or town trips,
   - but can only kill what spawns: a floor's platforms together are budgeted
     about 25 enemies (the median of every generated floor's spawn caps) and
     each wave, every P.WAVE_EVERY seconds, brings half of that budget. So
     kills are capped at 25 / 2 / WAVE_EVERY a second, however fast you shoot,
   - earns EXP only from kills (no quests, bosses or multiplayer boost).
   Enemy HP is the average of the species of the areas covering that level
   (the top band's past the last area).

   The spec this is tuned to (see the check at the foot of the output):
   3 casts to kill at Lv.1, 10 casts to kill at Lv.100. A "cast" is one
   press of Z firing its whole volley, so it is the number a player feels.

   npm run pace                  every 10 levels, full Fervor
   npm run pace -- --to 60       up to Lv.60
   npm run pace -- --every 1     every level
   npm run pace -- --no-fervor   no Fervor stacks (Z alone builds none:
                                 only links do)
   npm run pace -- --floor-cap 36  the floor's total mob budget (default 25)
   npm run pace -- --hp1 470 --hp100 2900000
                                 what-ifs: the two ends of the enemy HP curve
   npm run pace -- --kills-last 750
                                 the kills-per-level curve's Lv.100 end
   npm run pace -- --casts-first 3 --casts-last 10
                                 the spec the check at the foot measures
   ============================================================ */
import { P, SKILLS } from '../src/config';
import { CRIT_BASE, passiveDmg } from '../src/combat';
import { areaMobs } from '../src/floor';
import { gearFor, weaponWatt } from '../src/gear';
import { jobForLevel, KILLS_FIRST, KILLS_LAST, MAX_LEVEL } from '../src/progress';
import { levelCurve, LV_1_HP, LV_100_HP } from '../src/state';
import type { MobType, SkillKey } from '../src/types';
import { PATHS } from '../src/world';

const arg = (name: string, dflt: number): number => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? Number(process.argv[i + 1]) : dflt;
};
const TO = arg('--to', MAX_LEVEL), EVERY = arg('--every', 10);
// what-ifs: the two ends of the enemy HP curve, and of the kills-per-level curve
const HP_1 = arg('--hp1', LV_1_HP), HP_100 = arg('--hp100', LV_100_HP);
const KILLS_100 = arg('--kills-last', KILLS_LAST);
// the spec: casts to kill at the first and last levels that need killing
const CASTS_FIRST = arg('--casts-first', 3), CASTS_LAST = arg('--casts-last', 10);
const mobHp = (t: MobType, level: number): number => HP_1 * (HP_100 / HP_1) ** levelCurve(level) * (t.hp / 100);
const killsToLevel = (l: number): number => KILLS_FIRST * (KILLS_100 / KILLS_FIRST) ** ((l - 1) / (MAX_LEVEL - 2));
const FERVOR = process.argv.includes('--no-fervor') ? 0 : P.FERVOR_MAX;
/** Kills a second the floor can supply: its enemies, refilled every wave. */
const SUPPLY = arg('--floor-cap', 25) / 2 / P.WAVE_EVERY;
/** Share of play time spent actually attacking, for the second column. */
const UPTIME = 0.7;

/** The Z skill in hand at a level: Quick Shot, then each upgrade from its job. */
function zSkill(job: number): SkillKey {
  let key: SkillKey = 'quick-shot';
  for (;;) {
    const up = (Object.keys(SKILLS) as SkillKey[]).find((k) => SKILLS[k].upgrades === key && SKILLS[k].job <= job);
    if (!up) return key;
    key = up;
  }
}

/** The species an equal-level fight would meet at `level`. */
function speciesAt(level: number): MobType[] {
  const top = Math.max(...PATHS.map((p) => p.lvl[1]));
  const at = Math.min(level, top);
  const areas = PATHS.filter((p) => p.lvl[0] <= at && at <= p.lvl[1]).map((p) => p.name);
  return [...new Set(areas.flatMap(areaMobs))];
}

/** Average crit multiplier on a hit: crit chance (capped at 100%, the overflow
 *  becoming crit damage) times the crit's extra damage. */
function critFactor(): number {
  const raw = 0.15 + FERVOR * P.FERVOR_CRIT; // no LUK: every AP goes to DEX
  return 1 + Math.min(1, raw) * (CRIT_BASE + Math.max(0, raw - 1) - 1);
}

interface Row { level: number; z: string; perHit: number; perCast: number; scale: number; hp: number; hitsToKill: number; casts: number; perKill: number; perLevel: number }

function rowAt(level: number): Row {
  const job = jobForLevel(level).job;
  const z = SKILLS[zSkill(job)];
  const twin = job >= SKILLS['twin-echoes'].job;
  const haste = job >= SKILLS.haste.job ? (SKILLS.haste.bonus ?? 0) : 0;
  const dex = P.STAT_START + (level - 1);
  const shots = (z.hits ?? 1) * (twin ? 2 : 1);
  const perHit = weaponWatt(gearFor('weapon', level)) * dex * passiveDmg() * (twin ? 0.6 : 1) * (z.dmg / 100) * critFactor();
  const cycle = (z.use + z.delay) / (1 + haste);
  const mobs = speciesAt(level);
  // the curve's own HP at this level, before the species multiplier (avg hp/100)
  const base = HP_1 * (HP_100 / HP_1) ** levelCurve(level);
  // each species takes whole casts; a cast hits its full count of targets
  const times = mobs.map((t) => {
    const hp = mobHp(t, level);
    const casts = Math.ceil(Math.ceil(hp / perHit) / shots);
    return { hp, hits: Math.ceil(hp / perHit), casts, perKill: (casts * cycle) / (z.targets ?? 1) };
  });
  const avg = (f: (x: typeof times[number]) => number): number => times.reduce((s, x) => s + f(x), 0) / times.length;
  // shooting faster than the floor refills doesn't help
  const perKill = Math.max(avg((x) => x.perKill), 1 / SUPPLY);
  return {
    level, z: z.name, perHit, perCast: perHit * shots,
    scale: avg((x) => x.hp) / base,
    hp: avg((x) => x.hp), hitsToKill: avg((x) => x.hits), casts: avg((x) => x.casts),
    perKill, perLevel: perKill * killsToLevel(level),
  };
}

/** The HP-curve constant (Lv.1's or Lv.100's) that would make the average mob
 *  at this level take `target` casts to kill. */
const hpForCasts = (r: Row, target: number): number => Math.round((target * r.perCast) / r.scale);

const hrs = (s: number): string => (s / 3600).toFixed(1).padStart(6);
const pad = (s: string | number, n: number): string => String(s).padStart(n);
console.log(`Fervor stacks: ${FERVOR}. Kills capped at ${SUPPLY.toFixed(1)}/s by spawns. Hours at 100% / ${UPTIME * 100}% uptime.`);
console.log(`Enemy HP curve: Lv.1 ${HP_1} x Lv.100 ${HP_100.toLocaleString()}.\n`);
console.log('  LV  Z skill        dmg/hit     enemy HP  hits  casts  s/kill  min/level   total h  total h@70%');
let total = 0;
for (let level = 1; level < TO; level++) {
  const r = rowAt(level);
  total += r.perLevel;
  if ((level + 1) % EVERY === 0 || level + 1 === TO || level === 1) {
    console.log(`${pad(level, 4)}  ${r.z.padEnd(12)} ${pad(Math.round(r.perHit), 9)} ${pad(Math.round(r.hp), 12)} ${pad(r.hitsToKill.toFixed(1), 5)} ${pad(r.casts.toFixed(1), 6)} ${pad(r.perKill.toFixed(2), 7)} ${pad((r.perLevel / 60).toFixed(1), 10)}   ${hrs(total)}       ${hrs(total / UPTIME)}`);
  }
}
// The spec check: the cast counts at the two ends of the curve, named for the
// HP constants that set them, so the suggestion can be pasted back in.
const report = (label: string, r: Row, target: number): string => {
  const ok = Math.abs(r.casts - target) < 0.5;
  const want = hpForCasts(r, target);
  return `${label.padEnd(6)} ${r.z.padEnd(12)} ${pad(r.casts.toFixed(1), 4)} casts vs ${target}  ${ok ? '✓ on spec' : `off — set ${label} to ${want.toLocaleString()}`}`;
};
const firstRow = rowAt(1), lastRow = rowAt(MAX_LEVEL);
console.log(`\n${report('Lv.1', firstRow, CASTS_FIRST)}`);
console.log(`${report('Lv.100', lastRow, CASTS_LAST)}`);
console.log(`\nLv.1 -> Lv.${TO}: ${(total / 3600).toFixed(1)} h of nonstop attacking, ${(total / UPTIME / 3600).toFixed(1)} h at ${UPTIME * 100}% uptime.`);
