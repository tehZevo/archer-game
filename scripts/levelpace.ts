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

   npm run pace                  every 10 levels, full Fervor
   npm run pace -- --to 60       up to Lv.60
   npm run pace -- --every 1     every level
   npm run pace -- --no-fervor   no Fervor stacks (Z alone builds none:
                                 only links do)
   npm run pace -- --floor-cap 36  the floor's total mob budget (default 25)
   npm run pace -- --hp100 300000 --kills-last 750
                                 what-ifs: the Lv.100 ends of the enemy HP
                                 and kills-per-level curves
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
// what-ifs: the Lv.100 end of the enemy HP curve, and of the kills-per-level curve
const HP_100 = arg('--hp100', LV_100_HP), KILLS_100 = arg('--kills-last', KILLS_LAST);
const mobHp = (t: MobType, level: number): number => LV_1_HP * (HP_100 / LV_1_HP) ** levelCurve(level) * (t.hp / 100);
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

interface Row { level: number; z: string; perHit: number; hp: number; hitsToKill: number; perKill: number; perLevel: number }

function rowAt(level: number): Row {
  const job = jobForLevel(level).job;
  const z = SKILLS[zSkill(job)];
  const twin = job >= SKILLS['twin-echoes'].job;
  const haste = job >= SKILLS.haste.job ? (SKILLS.haste.bonus ?? 0) : 0;
  const dex = P.STAT_START + (level - 1);
  const shots = (z.hits ?? 1) * (twin ? 2 : 1);
  const perHit = weaponWatt(gearFor('weapon', level)) * dex * passiveDmg() * (twin ? 0.6 : 1) * (z.dmg / 100) * critFactor();
  const cycle = (z.use + z.delay) / (1 + haste);
  // each species takes whole casts; a cast hits its full count of targets
  const times = speciesAt(level).map((t) => {
    const hp = mobHp(t, level);
    const casts = Math.ceil(Math.ceil(hp / perHit) / shots);
    return { hp, hits: Math.ceil(hp / perHit), perKill: casts * cycle / (z.targets ?? 1) };
  });
  const avg = (f: (x: typeof times[number]) => number): number => times.reduce((s, x) => s + f(x), 0) / times.length;
  // shooting faster than the floor refills doesn't help
  const perKill = Math.max(avg((x) => x.perKill), 1 / SUPPLY);
  return { level, z: z.name, perHit, hp: avg((x) => x.hp), hitsToKill: avg((x) => x.hits), perKill, perLevel: perKill * killsToLevel(level) };
}

const hrs = (s: number): string => (s / 3600).toFixed(1).padStart(6);
const pad = (s: string | number, n: number): string => String(s).padStart(n);
console.log(`Fervor stacks: ${FERVOR}. Kills capped at ${SUPPLY.toFixed(1)}/s by spawns. Hours at 100% / ${UPTIME * 100}% uptime.\n`);
console.log('  LV  Z skill        dmg/hit     enemy HP  hits  s/kill  min/level   total h  total h@70%');
let total = 0;
for (let level = 1; level < TO; level++) {
  const r = rowAt(level);
  total += r.perLevel;
  if ((level + 1) % EVERY === 0 || level + 1 === TO || level === 1) {
    console.log(`${pad(level, 4)}  ${r.z.padEnd(12)} ${pad(Math.round(r.perHit), 9)} ${pad(Math.round(r.hp), 12)} ${pad(r.hitsToKill.toFixed(1), 5)} ${pad(r.perKill.toFixed(2), 7)} ${pad((r.perLevel / 60).toFixed(1), 10)}   ${hrs(total)}       ${hrs(total / UPTIME)}`);
  }
}
console.log(`\nLv.1 -> Lv.${TO}: ${(total / 3600).toFixed(1)} h of nonstop attacking, ${(total / UPTIME / 3600).toFixed(1)} h at ${UPTIME * 100}% uptime.`);
