import { mobSize } from './mobart';
import type { Fx, MobType, SkillDef, SkillKey } from './types';

/* ============================================================
   MOVEMENT ENGINE
   Real client constants (Map.wz/Physics.img), 30 Hz fixed step,
   trapezoidal integration so jump height is frame-rate proof.
   ============================================================ */
export const P = {
  WAVE_EVERY: 10,      // s between enemy waves (each tops spawn zones up to their cap; was 8)
  WATT_BASE: 5,        // a Lv.1 weapon's watt: base attack is this × DEX (see gear.weaponWatt)
  WATT_MAX: 100,       // ...and a Lv.100 weapon's, scaling exponentially between the two
  STAT_START: 10,      // every core stat starts at this; AP is the only growth (see progress.statsForLevel)
  HEAT_HOT: 3,         // kills on one platform (cooling by half each wave) before its enemies start turning up elsewhere
  HEAT_EXTRA: 2,       // ...how many over its cap another platform can hold meanwhile
  STEP: 1 / 30,        // g_FrameDt30FPS = 0.0333
  GRAVITY: 694.98,     // px/s^2 (10% under 772.2)
  TERMINAL: 670,       // terminalVelocity (enemies, coins)
  FALL_MAX: 384,       // the player's top falling speed, px/s (24 tiles/s): long drops feel less floaty
  FALL_TILES: 24,      // tiles of drop before a landing hurts
  FALL_DMG_MIN: 10,    // damage at exactly that height...
  FALL_TILES_FULL: 48, // ...rising to the full amount once the drop is this deep
  FALL_DMG_MAX: 50,    // ...the damage a drop of FALL_TILES_FULL (or more) deals
  WALK: 66,            // halved from 131
  JUMP_V: 189,         // 10% under 210
  JUMP_H: 81.25,       // halved from 162.5
  ROLL_HOP_V: 120,     // a Gale Stream jump's small hop (less than a full jump)
  ROLL_VX: 150,        // ...and the dive roll's forward speed, px/s
  ROLL_INVULN: 0.3,    // s of invulnerability the dive roll grants
  ROLL_USE: 0.5,       // s the dodge roll's use time (the Gale Stream holds fire through it)...
  ROLL_DELAY: 0.2,     // ...and its recovery (the stream fires again as this starts)
  CLIMB_RUSH: 528,     // Up + Jump on a rope/ladder: rush speed, px/s (the Acrobatics bonus, folded in)
  CLIMB_RUSH_POP: 1.1, // ...then hop off the top at this fraction of JUMP_V: clears AIR_MIN_H, so an aerial can follow
  CLIMB: 90,           // rope/ladder climb speed, px/s (was 140)
  DROP_HOP_V: 110,     // Down+Jump hop before falling through (v²/2g ≈ 6px)
  GLIDE_VX: 190,       // Feather Step forward launch speed, px/s (was 160; ×1-1.3 with rank)
  GLIDE_VY_MAX: 162,   // max upward speed after Feather Step (10% under 180)
  GLIDE_MAX: 2,        // Feather Steps per jump (they come back once you stand or climb)
  REGEN_EVERY: 5,      // s between HP/MP regen ticks
  REGEN_FRAC: 0.05,    // fraction of max HP/MP restored per tick
  COMBAT_TIME: 5,      // s after attacking or being hit with no HP regen (and no sitting down)
  SIT_REGEN: 0.05,     // share of max HP and of max MP restored per second while seated on a chair
  BARRAGE_UP: 43,      // px Skyward Assault warps straight up: a fixed rise (~2/3 of the old 64, so the strike lands sooner; a launched enemy peaks ~90px up, so it stays in the strike box)
  ARROW_V: 600,        // arrow speed (px/s)
  BOLT_V: 420,         // Bolt Flurry bolt speed (px/s)
  Z_WINDUP: 0.10,      // s Double Shot draws the bow before the arrows fly
  GALE_RATE: 8,        // Gale Stream shots per second (Haste speeds it up)
  GALE_RANGE: 176,     // px ahead of you Gale Stream reaches
  GALE_SLOW: 0.6,      // walk speed while streaming
  USE_TIME: 0.5,       // s an attack skill locks other skills + movement (links bypass)
  DELAY_TIME: 0.2,     // s of recovery after the animation (see delayTime; links skip it)
  BANNER_T: 2.4,       // s a big on-screen banner (Sage, level-up, achievement) stays up
  BANNER_FADE: 0.4,    // s of that it spends fading out (the rest is full brightness)
  ACCEL: 1600,         // groundedAccelForce
  MOB_SPEED: 0.5,     // ...and the most move too fast: every enemy's spd is halved
  RUSH_DIST: 80,      // px the Rush Toss slide always travels: it stops here, not early
  RUSH_GRAB: 22,      // px ahead of the player the slide picks enemies up
  RUSH_GRAB_BACK: 10, // ...and px behind, so an enemy you just passed still counts
  RUSH_HIT: 0.4,      // the slide hits each enemy once as it scoops them up, at this share of Rush Toss's damage
  // Electric Blitz: Q's charged upgrade. A rush you can bank up to 2 of.
  BLITZ_CHARGE_T: 4,   // s to recharge one charge, its only cooldown: one charge refills at a time (a linked skill cuts 1s off)
  BLITZ_MAX: 2,        // charges banked at full
  FERVOR_MAX: 30,      // Fervor stacks at full (one per link)
  FERVOR_CRIT: 0.05,   // crit chance each Fervor stack adds (past 100% it becomes crit damage)
  FERVOR_T: 10,        // s without a link before every stack is lost
  TEMPEST_FERVOR: 10,  // stacks Trefoil Tempest spends
  AQUA_FERVOR: 10,     // Aqua Barrier only holds above this many stacks
  TOSS_T: 0.2,        // s the toss takes, after the slide's use time and before the recovery (see castTime): the move is 0.7s end to end
  BLITZ_DIST: 128,     // px the blitz travels
  BLITZ_BUILD: 0.2,    // s she stands while the bolt builds, before she's fired along it (part of the use time: the slide gets the rest)
  // Talon Dive: Q's air form. A diagonal plunge that carries enemies with you.
  DIVE_WINDUP: 0.1,    // s she coils before the plunge starts (the windup)
  DIVE_VX: 420,        // px/s forward (as fast as down: a 45° plunge)
  DIVE_VY: 420,        // px/s down
  DIVE_TIME: 0.3,      // s the plunge lasts before the landing roll
  DIVE_DIST: 96,       // px the Talon Dive travels in all, plunge plus landing roll
  DIVE_EASE: 24,       // px before the dive's travel runs out (still airborne) that it slows over
  PLUNGE_W: 140,       // Ember Rain: width of the column it rains into, px (its bolts fan out
                       // to its edges: a 60 degree cone from the ring)
  PLUNGE_DEPTH: 88,    // ...and how far below your feet it reaches, px (half the old 176)
  PLUNGE_HOP: 121.5,   // px/s bump added to your upward velocity (10% under 135)
  PLUNGE_MAX: 160,     // ...capped so vy never exceeds -160 (upward); faster speeds are left untouched
  EMBER_RING: 32,      // Ember Rain: how far above your feet its ring hangs (its bolts fire from there), px
  EMBER_BURN_DUR: 4,   // Ember Rain: seconds the burn it lights lasts (each cast restarts it)
  EMBER_BURN_DOT: 0.4, // ...damage per second per stack, as a fraction of your attack
  EMBER_BURN_STACKS: 1, // ...stacks each cast adds (capped at the status MAX_STACKS)
  // Crystal Tide: E's ground form. Amethyst crystals erupt in a wave ahead of you.
  TIDE_CD: 8,          // s (a long cooldown, shortened by linked skills)
  TIDE_REACH: 128,     // px: the wave runs from just ahead of you out to this far in front
  SHOT_REACH: 85,      // px: how far ahead the Z slot finds its targets (Quick Shot and Double Shot share it)
  SPIN_R: 44,          // Cyclone Sweep: reach of the sweep around you, px
  SPIN_RISE_V: 22.5,   // px/s: the midair sweep lifts you at this steady speed (was a slow fall)
  SPIN_CD: 8,          // ...and its cooldown, s (so one jump gets one sweep)

  TEMPEST_R: 96,       // Trefoil Tempest: radius of the sweep around you, px
  RISE_VY: 430,        // Rising Arrow: your jump matches a launched enemy's (see damage's launch), so you rise together
  RISE_VX: 40,         // ...with a little forward drift, to stay over them
  FRICTION: 700,       // ground friction when no input (a short slide)
  SLOPE_LAND: 1,       // share of a fall's speed along a ramp kept as a slide down it on landing
  AIR_BRAKE: 320,      // px/s^2: in the air, holding against your motion only slows you (never reverses); 25% longer to stop than at 400
  HIT_HOP: 130,        // px/s up when an enemy hits you: a little ~8px bump off the ground...
  HIT_PUSH: 90,        // ...and this fast back, away from the enemy
} as const;

/* ---------------- world / map ----------------
   The tower is taller than it is wide: a vertical climb of floors.
   All geometry snaps to a TILE-pixel grid so the world is tile based. */
export const WORLD = { w: 640, h: 640 };

/* ---------------- areas ---------------- */
/* The tower is divided into named regions, one per town block: floors 1-9
   (capped by the town on 10) are the Beach, floors 11-19 the Forest, and so
   on, cycling every 10 floors. */

/* (which area a floor is in, and what it's called: see world.ts) */

/** Camera deadzone, as fractions of the view: the player (centre x, feet y)
 *  moves freely inside this box; outside it the camera eases toward the
 *  position that puts the player back on the box edge. */
export const CAM = { left: 0.46, right: 0.54, top: 0.64, bottom: 0.80, LERP: 8 };
export const TILE = 16;

/* ---------------- skills ----------------
   Five active buttons. The main attack (Z) is available from Lv.1 and a new
   skill unlocks every 5 levels. Jump (C) and Feather Step (D) are movement. */
/** What a launcher (Rush Toss, Electric Blitz, Crystal Tide, Ember Rain, the
 *  Talon Dive's landing) links into: the link skills, the Q slot (Talon
 *  Dive in the air) and W's air form, the Cyclone Sweep. */
const LAUNCHER_LINKS: SkillKey[] = ['rising-arrows', 'skyward-assault', 'rush-toss', 'electric-blitz', 'talon-dive', 'cyclone-sweep'];

export const SKILLS: Record<SkillKey, SkillDef> = {
  // `use` is the use time (see SkillDef); the Z slot's shots have no
  // cooldown, so their pace is their use time alone (which Haste speeds up).
  // The rows run by job, and within a job the skills you press come before the
  // passives: this is the order the skills screen lists each tab in.
  // The starter attack: no slot on the skill bar (it is the Z key itself), and
  // it isn't listed on the Archer tab. It links into nothing until you buy the
  // upgrade on Z (Double Shot), which carries the aerial kit's four links.
  'quick-shot': { id: 'quick-shot', key: 'z', linksInto: [], keyed: true, hidden: true, name: 'Quick Shot', job: 1,
       cd: 0, use: 0.2, delay: 0.4, mp: 5, dmg: 80, hits: 2, targets: 1,
       desc: 'Hits the closest enemy in range twice' },
  'double-shot': { id: 'double-shot', key: 'z', linksInto: ['rush-toss', 'electric-blitz', 'talon-dive', 'crystal-tide', 'trefoil-tempest'], upgrades: 'quick-shot', name: 'Double Shot', job: 1, learn: true,
       cd: 0, use: 0.2, delay: 0.4, mp: 5, dmg: 80, hits: 2, targets: 3,
       desc: 'Hits the 3 closest enemies in range twice' },
  'feather-step': { id: 'feather-step', key: 'd', linksInto: ['feather-step', 'talon-dive', 'ember-rain', 'double-shot', 'bolt-flurry'], keyed: true, name: 'Feather Step', job: 1, learn: true,
       cd: 0, use: 0.3, delay: 0, mp: 10, dmg: 0,
       desc: 'A mid-air second jump that launches you forward' },
  'rush-toss': { id: 'rush-toss', key: 'q', linksInto: [...LAUNCHER_LINKS.filter((k) => k !== 'rush-toss'), 'double-shot', 'bolt-flurry', 'crystal-tide', 'trefoil-tempest'], keyed: true, bar: true, name: 'Rush Toss', job: 2,
       cd: 3, use: 0.3, delay: 0.5, mp: 20, dmg: 200, targets: 6,
       desc: 'Launch enemies airborne, linking into the aerial kit' },
  'rising-arrows': { id: 'rising-arrows', key: 'w', keyed: true, bar: true, name: 'Rising Arrows', job: 2,
       cd: 0, use: 0.4, delay: 0.2, mp: 30, dmg: 80, hits: 4, targets: 4,
       desc: 'Airborne-only volley after Rush Toss' },
  'acrobatics': { id: 'acrobatics', name: 'Acrobatics', job: 2, passive: true,
        cd: 0, mp: 0, dmg: 0,
        desc: 'Up + Jump rushes up ropes and ladders' },
  'fervor': { id: 'fervor', name: 'Fervor', job: 2, passive: true,
        cd: 0, mp: 0, dmg: 0,
        desc: 'Each link builds a Fervor stack (up to 30): 5% crit chance each. They fade 10s after your last link' },
  // A movement passive: faster and higher jumps.
  'nimble': { id: 'nimble', name: 'Nimble', job: 2, passive: true,
        cd: 0, mp: 0, dmg: 0,
        desc: 'Move speed up 40%, jump height up 20%' },
  // The air forms of Q, W and E: their own rows and unlock levels, each with
  // no cooldown (use time only) and chaining into its ground form.
  'talon-dive': { id: 'talon-dive', key: 'q', linksInto: [...LAUNCHER_LINKS, 'feather-step', 'crystal-tide', 'double-shot', 'bolt-flurry'], name: 'Talon Dive', job: 3,
       cd: 3, use: 0.4, delay: 0.5, mp: 40, dmg: 300, hits: 1, targets: 6, requires: 'rush-toss',
       desc: 'Mid-air Q: rake down on golden talons, then roll into the ground rush' },
  'ember-rain': { id: 'ember-rain', key: 'e', linksInto: ['cyclone-sweep', 'talon-dive', 'trefoil-tempest', 'ember-rain'], name: 'Ember Rain', job: 3,
       cd: 0, use: 0.4, delay: 0.2, mp: 30, dmg: 200, hits: 2, targets: 10,
       desc: 'Mid-air E: rain burning bolts down onto enemies beneath you, setting them alight' },
  'skyward-assault': { id: 'skyward-assault', key: 'w', linksInto: ['cyclone-sweep', 'talon-dive', 'trefoil-tempest', 'double-shot', 'bolt-flurry', 'rush-toss', 'ember-rain', 'feather-step'], upgrades: 'rising-arrows', name: 'Skyward Assault', job: 3,
       cd: 0, use: 0.6, delay: 0.2, mp: 40, dmg: 140, hits: 4, targets: 6, requires: 'rising-arrows',
       desc: 'After Rush Toss: leap up to launched enemies' },
  // Passives: no key; their effect is `bonus` (0 until learned).
  'twin-echoes': { id: 'twin-echoes', name: 'Twin Echoes', job: 3, passive: true,
        cd: 0, mp: 0, dmg: 0, bonus: 2,
        desc: 'A shadow archer shoots with you, doubling the arrows your attacks fire. Each arrow deals 60% damage' },
  // A defensive passive: a shell of water that blunts every hit. It only
  // raises a shield while Fervor is high, so it asks for the Fleetfoot skill.
  'aqua-barrier': { id: 'aqua-barrier', name: 'Aqua Barrier', job: 3, passive: true,
        requires: 'fervor',
        cd: 0, mp: 0, dmg: 0, bonus: 0.3,
        desc: 'Above 10 Fervor, an aqua barrier shields you: damage taken down 30%' },
  // Ties Ember Rain's burn into Fervor: links on burning enemies build faster.
  'kindling': { id: 'kindling', name: 'Kindling', job: 3, passive: true,
        requires: 'fervor',
        cd: 0, mp: 0, dmg: 0,
        desc: 'Links that hit a burning enemy build 2 Fervor instead of 1' },
  'bolt-flurry': { id: 'bolt-flurry', key: 'z', linksInto: ['rush-toss', 'electric-blitz', 'talon-dive', 'crystal-tide', 'trefoil-tempest'], upgrades: 'double-shot', name: 'Bolt Flurry', job: 4,
       cd: 0, use: 0.2, delay: 0.4, mp: 120, dmg: 220, hits: 4, targets: 6,
       desc: 'Multi-arrow burst that stuns' },
  'electric-blitz': { id: 'electric-blitz', key: 'q', linksInto: ['rising-arrows', 'skyward-assault', 'rush-toss', 'electric-blitz', 'double-shot', 'bolt-flurry', 'crystal-tide', 'trefoil-tempest'], upgrades: 'rush-toss', name: 'Electric Blitz', job: 4,
       cd: 0, use: 0.5, delay: 0.5, mp: 320, dmg: 380, hits: 2, targets: 10, rushHits: 2,
       desc: 'A charged rush that carries enemies with you (2 charges)' },
  'cyclone-sweep': { id: 'cyclone-sweep', key: 'w', linksInto: ['feather-step', 'talon-dive', 'ember-rain', 'double-shot', 'bolt-flurry'], name: 'Cyclone Sweep', job: 4,
       cd: P.SPIN_CD, use: 0.6, delay: 0.4, mp: 280, dmg: 200, hits: 4, targets: 8, requires: 'skyward-assault',
       desc: 'Mid-air W: a 360-degree sweep around you' },
  'crystal-tide': { id: 'crystal-tide', key: 'e', linksInto: ['rush-toss', 'electric-blitz', 'double-shot', 'bolt-flurry', 'trefoil-tempest'], keyed: true, bar: true, name: 'Crystal Tide', job: 4,
       cd: P.TIDE_CD, use: 0.4, delay: 0.6, mp: 300, dmg: 400, hits: 2, targets: 4,
       desc: 'Amethyst crystals erupt in a wave along the ground ahead of you' },
  'trefoil-tempest': { id: 'trefoil-tempest', key: 'r', linksInto: ['rush-toss', 'electric-blitz', 'talon-dive', 'ember-rain', 'double-shot', 'bolt-flurry', 'feather-step', 'crystal-tide', 'cyclone-sweep', 'trefoil-tempest'], keyed: true, bar: true, name: 'Trefoil Tempest', job: 4,
       cd: 0, use: 0.6, mp: 400, dmg: 300, hits: 6, targets: 12,
       desc: 'Spends 10 Fervor: a storm sweeps up and around you, striking every enemy it passes' },
  // Fired by holding Z: after a Double Shot / Bolt Flurry, keep Z held to stream
  // arrows into the closest enemy ahead (see rapid.ts). mp is per shot.
  'gale-stream': { id: 'gale-stream', key: 'z', name: 'Gale Stream', job: 4,
       cd: 0, use: 0.1, mp: 50, dmg: 110, hits: 2, targets: 1,
       desc: 'Hold Z after a shot: a stream of arrows into the closest enemy, and you can walk while firing' },
  'haste': { id: 'haste', name: 'Haste', job: 4, passive: true,
        cd: 0, mp: 0, dmg: 0, bonus: 0.2,
        desc: 'Attack speed up (shorter use time, not cooldowns)' },
};

/** Skills you start with learned (1st job skills, except those bought with SP). */
export const startsLearned = (k: SkillKey): boolean => SKILLS[k].job === 1 && !SKILLS[k].learn;

/** The skills fired by their own key (an upgrade fires from its base's key,
 *  an air form from its ground form's: see castrules.AIR_FORM). */
export const SKILL_ORDER: SkillKey[] = (Object.keys(SKILLS) as SkillKey[]).filter((k) => SKILLS[k].keyed);

/** The action (input binding id) a skill fires from: Rush Toss, its Electric
 *  Blitz upgrade and its Talon Dive air form all ride the Q action. */
export const slotOf = (k: SkillKey): string => SKILLS[k].key ?? '';

/** The buttons shown in the on-canvas skill bar: the attack keys Z (main), Q,
 *  W, E, R. Slots upgrade in place (Double Shot to Bolt Flurry at Lv.30). */
export const SKILL_BAR: { label: string; skill: SkillKey }[] = SKILL_ORDER
  .filter((k) => SKILLS[k].bar)
  .map((k) => ({ label: slotOf(k), skill: k }));

/** Skills that only work as a link (off Rush Toss and the other launchers). */
export const LINKED_SKILLS: SkillKey[] = ['rising-arrows', 'skyward-assault'];

/** The old terse key codes (pre-slug), mapped to their current slug, so saves
 *  written before the rename load correctly. RA (Rising Arrow) is retired. */
export const LEGACY_KEYS: Record<string, SkillKey> = {
  // the terse codes of the first saves
  Z: 'quick-shot', AC: 'acrobatics', D: 'feather-step', Q: 'rush-toss', W: 'rising-arrows', E: 'crystal-tide', R: 'trefoil-tempest',
  AB: 'skyward-assault', S: 'bolt-flurry', EB: 'electric-blitz', AD: 'talon-dive', PV: 'ember-rain', MS: 'cyclone-sweep', ES: 'twin-echoes',
  IR: 'fervor', HA: 'haste', NI: 'nimble', RA: 'quick-shot',
  // the ids before the slugs (save v4 and earlier)
  z: 'quick-shot', d: 'feather-step', ac: 'acrobatics', 'ground-q': 'rush-toss', 'ground-w': 'rising-arrows', 'ground-e': 'crystal-tide',
  s: 'bolt-flurry', 'air-q': 'talon-dive', 'air-w': 'cyclone-sweep', 'air-e': 'ember-rain', r: 'trefoil-tempest', eb: 'electric-blitz',
  ab: 'skyward-assault', 'held-z': 'gale-stream', es: 'twin-echoes', ir: 'fervor', ha: 'haste',
  ni: 'nimble', bu: 'aqua-barrier',
};

/* ---------------- mobs ---------------- */
export const MOB_TYPES: MobType[] = [
  { n: 'Garden Snail', lvl: 1,  hp: 90,  w: 17, h: 14, spd: 52,  dmg: 2.8,  col: '#5fb8f0', areas: ['Whispering Woods'] },
  { n: 'Enemy Crab',   lvl: 2,  hp: 125,  w: 20, h: 13, spd: 70,  dmg: 3.8,  col: '#e8643c', areas: ['Tide Pools', 'Sunlit Shore'] },
  { n: 'Hermit Crab',  lvl: 3,  hp: 150,  w: 18, h: 16, spd: 40,  dmg: 4.5,  col: '#e8b48a', areas: ['Sunlit Shore'] },
  { n: 'Gull',         lvl: 4,  hp: 80,  w: 18, h: 12, spd: 90,  dmg: 2.4,  col: '#f4f7fc', fly: true, areas: ['Sunlit Shore', 'Endless Sky'] },
  { n: 'Boar',   lvl: 8,  hp: 125,  w: 23, h: 18, spd: 78,  dmg: 3.8,  col: '#e79ac4', areas: ['Whispering Woods', '*'] },
  { n: 'Wisp',       lvl: 14, hp: 80,  w: 16, h: 17, spd: 96,  dmg: 2.4,  col: '#b98cf5', fly: true, areas: ['Murky Swamp', '*'] },
  { n: 'Iron Hog',   lvl: 28, hp: 105,  w: 26, h: 21, spd: 60,  dmg: 3.1,  col: '#8fa2b8', areas: ['Old Keep'] },
  // each area's own pair (art in mobart.ts; '*' also joins the pool for areas without a set)
  { n: 'Beetle',         lvl: 6,  hp: 105, ...mobSize('Beetle'),         spd: 55,  dmg: 3.1, col: '#3a7a4a', areas: ['Whispering Woods'] },
  { n: 'Rabbit',         lvl: 6,  hp: 150, ...mobSize('Rabbit'),         spd: 95,  dmg: 4.5, col: '#f4eee4', areas: ['Sunny Meadows'] },
  { n: 'Bee',            lvl: 7,  hp: 80, ...mobSize('Bee'),            spd: 100, dmg: 2.4, col: '#f0c030', fly: true, areas: ['Sunny Meadows'] },
  { n: 'Frog',           lvl: 10, hp: 115, ...mobSize('Frog'),           spd: 80,  dmg: 3.4, col: '#5aa84a', areas: ['Misty Riverbank'] },
  { n: 'Otter',          lvl: 11, hp: 150, ...mobSize('Otter'),          spd: 85,  dmg: 4.5, col: '#8a5a34', areas: ['Misty Riverbank'] },
  { n: 'Goat',           lvl: 10, hp: 115, ...mobSize('Goat'),           spd: 75,  dmg: 3.4, col: '#e8e4dc', areas: ['Rolling Hills', 'Craggy Mountains'] },
  { n: 'Hawk',           lvl: 11, hp: 90, ...mobSize('Hawk'),           spd: 110, dmg: 2.8, col: '#8a5a34', fly: true, areas: ['Rolling Hills', 'Craggy Mountains', 'Endless Sky'] },
  { n: 'Bat',            lvl: 14, hp: 80, ...mobSize('Bat'),            spd: 105, dmg: 2.4, col: '#5a3a6a', fly: true, areas: ['Echoing Caves'] },
  { n: 'Rock Crawler',   lvl: 15, hp: 115, ...mobSize('Rock Crawler'),   spd: 45,  dmg: 3.4, col: '#6a6878', areas: ['Echoing Caves'] },
  { n: 'Slime',          lvl: 14, hp: 115, ...mobSize('Slime'),          spd: 50,  dmg: 3.4, col: '#7ac04a', areas: ['Murky Swamp'] },
  { n: 'Mushling',       lvl: 18, hp: 115, ...mobSize('Mushling'),       spd: 55,  dmg: 3.4, col: '#b4508a', areas: ['Mushroom Grotto'] },
  { n: 'Spore Puff',     lvl: 19, hp: 80, ...mobSize('Spore Puff'),     spd: 60,  dmg: 2.4, col: '#c8a8f0', fly: true, areas: ['Mushroom Grotto'] },
  { n: 'Crystal Golem',  lvl: 19, hp: 150, ...mobSize('Crystal Golem'),  spd: 40,  dmg: 4.5, col: '#7a6ac8', areas: ['Crystal Caverns'] },
  { n: 'Shard Bat',      lvl: 19, hp: 80, ...mobSize('Shard Bat'),      spd: 110, dmg: 2.4, col: '#5a44b0', fly: true, areas: ['Crystal Caverns'] },
  { n: 'Ruin Guardian',  lvl: 24, hp: 125, ...mobSize('Ruin Guardian'),  spd: 45,  dmg: 3.8, col: '#5a7a7a', areas: ['Sunken Ruins'] },
  { n: 'Jellyfish',      lvl: 24, hp: 125, ...mobSize('Jellyfish'),      spd: 50,  dmg: 3.8, col: '#e8a0d8', fly: true, areas: ['Sunken Ruins', 'Tide Pools'] },
  { n: 'Windup Soldier', lvl: 24, hp: 115, ...mobSize('Windup Soldier'), spd: 70,  dmg: 3.4, col: '#a83a3a', areas: ['Clockwork Spire'] },
  { n: 'Clockwork Bird', lvl: 24, hp: 80, ...mobSize('Clockwork Bird'), spd: 115, dmg: 2.4, col: '#a8803a', fly: true, areas: ['Clockwork Spire'] },
  { n: 'Dream Moth',     lvl: 30, hp: 80, ...mobSize('Dream Moth'),     spd: 90,  dmg: 2.4, col: '#c8b0e8', fly: true, areas: ['Dreamwood'] },
  { n: 'Shadow Fox',     lvl: 30, hp: 150, ...mobSize('Shadow Fox'),     spd: 105, dmg: 4.5, col: '#3a2e4a', areas: ['Dreamwood'] },
  { n: 'Reflection',     lvl: 30, hp: 115, ...mobSize('Reflection'),     spd: 85,  dmg: 3.4, col: '#a8c8e8', areas: ['Mirror Lake'] },
  { n: 'Ice Wisp',       lvl: 30, hp: 80, ...mobSize('Ice Wisp'),       spd: 95,  dmg: 2.4, col: '#c8e8ff', fly: true, areas: ['Mirror Lake'] },
  { n: 'Star Sprite',    lvl: 36, hp: 80, ...mobSize('Star Sprite'),    spd: 120, dmg: 2.4, col: '#fff0a0', fly: true, areas: ['Starfall Observatory'] },
  { n: 'Meteor Golem',   lvl: 36, hp: 150, ...mobSize('Meteor Golem'),   spd: 45,  dmg: 4.5, col: '#6a4a3a', areas: ['Starfall Observatory'] },
  { n: 'Void Blossom',   lvl: 40, hp: 115, ...mobSize('Void Blossom'),   spd: 30,  dmg: 3.4, col: '#8a4ad8', areas: ['Void Garden'] },
  // Ember Wastes
  { n: 'Cinder Hound',   lvl: 18, hp: 115, ...mobSize('Cinder Hound'),   spd: 100, dmg: 3.4, col: '#3a2a26', areas: ['Ember Wastes'] },
  { n: 'Ash Wisp',       lvl: 18, hp: 80, ...mobSize('Ash Wisp'),       spd: 95,  dmg: 2.4, col: '#ff9a40', fly: true, areas: ['Ember Wastes'] },
  // Old Keep
  { n: 'Armor Knight',   lvl: 18, hp: 125, ...mobSize('Armor Knight'),   spd: 45,  dmg: 3.8, col: '#8a8e9c', areas: ['Old Keep'] },
  { n: 'Keep Rat',       lvl: 17, hp: 80, ...mobSize('Keep Rat'),       spd: 110, dmg: 2.4, col: '#6a5a4a', areas: ['Old Keep'] },
  // Chapel Spire
  { n: 'Gargoyle',       lvl: 25, hp: 115, ...mobSize('Gargoyle'),       spd: 100, dmg: 3.4, col: '#7a7a84', fly: true, areas: ['Chapel Spire'] },
  { n: 'Choir Spirit',   lvl: 25, hp: 80, ...mobSize('Choir Spirit'),   spd: 70,  dmg: 2.4, col: '#fff0c8', fly: true, areas: ['Chapel Spire'] },
  // Sky Reef
  { n: 'Reef Ray',       lvl: 33, hp: 80, ...mobSize('Reef Ray'),       spd: 115, dmg: 2.4, col: '#5ad8c8', fly: true, areas: ['Sky Reef'] },
  { n: 'Coral Crawler',  lvl: 33, hp: 150, ...mobSize('Coral Crawler'),  spd: 50,  dmg: 4.5, col: '#ff9ab8', areas: ['Sky Reef'] },
  // Frozen Summit
  { n: 'Yeti',           lvl: 34, hp: 115, ...mobSize('Yeti'),           spd: 55,  dmg: 3.4, col: '#f0f6ff', areas: ['Frozen Summit'] },
  { n: 'Frost Wolf',     lvl: 33, hp: 80, ...mobSize('Frost Wolf'),     spd: 115, dmg: 2.4, col: '#c8dcf0', areas: ['Frozen Summit'] },
  { n: 'Null Wraith',    lvl: 40, hp: 80, ...mobSize('Null Wraith'),    spd: 100, dmg: 2.4, col: '#2a1a3a', fly: true, areas: ['Void Garden'] },

  // variants: cousins of an area's enemies at about the same level, with their own
  // look and stats. They live wherever their base (`of`) does unless they list their
  // own areas, and turn up in its place VARIANT_CHANCE of the time (see pickVariant).
  { n: 'Red Snail',       of: 'Garden Snail',   lvl: 2,  hp: 115, w: 17, h: 14,                   spd: 44,  dmg: 3.4, col: '#f07a5a' },
  { n: 'Green Snail',     of: 'Garden Snail',   lvl: 1,  hp: 80, w: 11, h: 10,                   spd: 58,  dmg: 2.4, col: '#4aa84a' },
  { n: 'Blue Crab',       of: 'Enemy Crab',           lvl: 3,  hp: 90, w: 20, h: 13,                   spd: 92,  dmg: 2.7, col: '#4a8ae8' },
  { n: 'Wild Boar',     of: 'Boar',           lvl: 9,  hp: 150, w: 23, h: 18,                   spd: 70,  dmg: 4.5, col: '#8a5a3a', areas: ['Whispering Woods'] },
  { n: 'Storm Gull',      of: 'Gull',           lvl: 5,  hp: 150, w: 18, h: 12,                   spd: 105, dmg: 4.5, col: '#8a94a8', fly: true, areas: ['Endless Sky'] },
  { n: 'Horned Beetle',   of: 'Beetle',         lvl: 7,  hp: 140, ...mobSize('Horned Beetle'),   spd: 50,  dmg: 4.2, col: '#8a5a2a' },
  { n: 'Brown Hare',      of: 'Rabbit',         lvl: 7,  hp: 115, ...mobSize('Brown Hare'),      spd: 115, dmg: 3.4, col: '#a8784a' },
  { n: 'Poison Frog',     of: 'Frog',           lvl: 11, hp: 80, ...mobSize('Poison Frog'),     spd: 85,  dmg: 2.4, col: '#3a6ae0' },
  { n: 'Ram',             of: 'Goat',           lvl: 11, hp: 150, ...mobSize('Ram'),             spd: 68,  dmg: 4.5, col: '#8a8478' },
  { n: 'Ember Crawler',   of: 'Rock Crawler',   lvl: 16, hp: 150, ...mobSize('Ember Crawler'),   spd: 55,  dmg: 4.5, col: '#8a2a1a' },
  { n: 'Bog Slime',       of: 'Slime',          lvl: 15, hp: 150, ...mobSize('Bog Slime'),       spd: 42,  dmg: 4.5, col: '#7a5a8a' },
  { n: 'Toadstool',       of: 'Mushling',       lvl: 19, hp: 150, ...mobSize('Toadstool'),       spd: 45,  dmg: 4.5, col: '#d83a3a' },
  { n: 'Quartz Golem',    of: 'Crystal Golem',  lvl: 20, hp: 115, ...mobSize('Quartz Golem'),    spd: 50,  dmg: 3.4, col: '#e8dce8' },
  { n: 'Ruin Sentinel',   of: 'Ruin Guardian',  lvl: 25, hp: 150, ...mobSize('Ruin Sentinel'),   spd: 40,  dmg: 4.5, col: '#8a7a4a' },
  { n: 'Blue Jelly',      of: 'Jellyfish',      lvl: 25, hp: 90, ...mobSize('Blue Jelly'),      spd: 65,  dmg: 2.7, col: '#70a8f0', fly: true },
  { n: 'Windup Captain',  of: 'Windup Soldier', lvl: 25, hp: 150, ...mobSize('Windup Captain'),  spd: 62,  dmg: 4.5, col: '#3a5aa8' },
  { n: 'Ghost Fox',       of: 'Shadow Fox',     lvl: 31, hp: 115, ...mobSize('Ghost Fox'),       spd: 125, dmg: 3.4, col: '#d8e4f0' },
  { n: 'Dark Reflection', of: 'Reflection',     lvl: 31, hp: 150, ...mobSize('Dark Reflection'), spd: 95,  dmg: 4.5, col: '#2a3a5a' },
  { n: 'Comet Golem',     of: 'Meteor Golem',   lvl: 37, hp: 115, ...mobSize('Comet Golem'),     spd: 58,  dmg: 3.4, col: '#4a5a7a' },
  { n: 'Thorn Blossom',   of: 'Void Blossom',   lvl: 41, hp: 150, ...mobSize('Thorn Blossom'),   spd: 30,  dmg: 4.5, col: '#d83a5a' },
  { n: 'Magma Hound',     of: 'Cinder Hound',   lvl: 19, hp: 150, ...mobSize('Magma Hound'),     spd: 105, dmg: 4.5, col: '#a8401a' },
  { n: 'Black Knight',    of: 'Armor Knight',   lvl: 19, hp: 150, ...mobSize('Black Knight'),    spd: 42,  dmg: 4.5, col: '#2a2c34' },
  { n: 'Bronze Gargoyle', of: 'Gargoyle',       lvl: 26, hp: 150, ...mobSize('Bronze Gargoyle'), spd: 95,  dmg: 4.5, col: '#a8803a', fly: true },
  { n: 'Storm Ray',       of: 'Reef Ray',       lvl: 34, hp: 115, ...mobSize('Storm Ray'),       spd: 125, dmg: 3.4, col: '#3a4a7a', fly: true },
  { n: 'Ice Yeti',        of: 'Yeti',           lvl: 35, hp: 150, ...mobSize('Ice Yeti'),        spd: 50,  dmg: 4.5, col: '#7ab0e0' },
];
// a variant without its own areas lives wherever its base does
for (const m of MOB_TYPES) if (m.of && !m.areas) m.areas = MOB_TYPES.find((b) => b.n === m.of)?.areas;

/** How many base enemy types an area fields (variants replace their base, so
 *  they don't count). Areas with fewer keep what they have. */
export const AREA_MOB_CAP = 3;

/** How often a spawning enemy turns up as one of its variants instead (if it has any here). */
export const VARIANT_CHANCE = 0.3;


/** Elites: now and then a floor enemy spawns bigger and tougher, with a gold
 *  outline, and is worth more. Multiples of the normal enemy's stats. */
/** The training dummy's DPS meter (see dummydps.ts): a combo ends GAP s after
 *  its last hit; DPS divides by at least MIN_T s, so the first hit doesn't read
 *  as infinite; only combos of BEST_MIN s or more can set the BEST. */
export const DUMMY_DPS = { GAP: 2, MIN_T: 1, BEST_MIN: 3 } as const;
export const ELITE = { CHANCE: 1 / 25, SCALE: 1.5, HP: 8, DMG: 1.6, EXP: 6, COINS: 5 } as const; // rarer, tougher, richer (was 1/8, x4 HP, x1.3 dmg, x3 EXP, 3 piles)

/** Animation length of each effect; an effect's lifetime t must not exceed it. */
export const FX_DUR: Record<Fx['type'], number> = {
  tracer: 0.14, levelUp: 0.9,
  'crystal-tide': 1.1, 'trefoil-tempest': 0.8, 'trefoil-tempest-air': 0.8, spin: SKILLS['cyclone-sweep'].use ?? P.USE_TIME,
  muzzle: 0.18, hit: 0.24, crit: 0.28, rush: 0.4, swoosh: 0.2,
  rain: 0.4, rainHit: 0.24, stunHit: 0.3, spirit: 0.3,
  skySwoosh: 0.2, diveHit: 0.24, crystalHit: 0.28, tempestHit: 0.24, skyHit: 0.24, spinHit: 0.24,
  emberHalo: 0.4, emberFan: 0.4, emberFlare: 0.3, burning: 0.5, climbRise: 0.3, diveWindup: 0.4, diveLand: 0.4,
  tossTrail: 0.3, blitzBolt: 0.6, tossFade: 0.16, blitzTrail: 0.35,
  galeMuzzle: 0.15, galeShot: 0.12, galeHit: 0.24,
  assaultRise: 0.35, assaultBang: 0.3, assaultStrike: 0.3, assaultDrop: 0.4, assaultHit: 0.24,
};
