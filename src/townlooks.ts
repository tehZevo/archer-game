import { BASIC, type Look } from './look';

/* ============================================================
   TOWN LOOKS
   Every town's stylist offers the basic styles and colours plus its
   own extras (a hair style or colour, and two eye colours, that suit
   the place). Seeing a
   stylist's extra unlocks it for good: from then on it's on offer at
   every stylist and the main menu's LOOK. Kept on this device.
   ============================================================ */

type Extra = { k: 'style' | 'hair' | 'eyes'; i: number };
/** The third hair style (Spiky for him, Twin tails for her): one unlock covers both bodies. */
const STYLE_3: Extra = { k: 'style', i: 2 };
const hair = (i: number): Extra => ({ k: 'hair', i: BASIC.hair! + i });
/** Eye colours, by EYES index (look.ts); black (0) is basic. */
const BROWN = 1, BLUE = 2, GREEN = 3, HAZEL = 4, VIOLET = 5, RED = 6, AMBER = 7;
const eyes = (...cols: number[]): Extra[] => cols.map((i) => ({ k: 'eyes', i }));

/** Each town's extras (hair colour indices count from the first non-basic colour).
 *  A hair extra is one town's own; eye colours are shared by several towns. */
export const TOWN_LOOKS: Record<string, Extra[]> = {
  'Saltwick Port': [hair(0), ...eyes(BLUE, HAZEL)],       // auburn
  'Driftwood Rest': [hair(13), ...eyes(BROWN, HAZEL)],    // sand
  'Mossgate Village': [hair(7), ...eyes(GREEN, HAZEL)],   // moss
  'Fernwick Hamlet': [STYLE_3, ...eyes(GREEN, BROWN)],
  'Sporehollow Camp': [hair(3), ...eyes(VIOLET, RED)],    // lavender
  'Glimmerdeep Town': [hair(12), ...eyes(BLUE, VIOLET)],  // violet
  'Gearholm City': [hair(15), ...eyes(HAZEL, AMBER)],     // slate
  'Treetop Rest': [...eyes(GREEN, HAZEL)],                // every hair colour is spoken for: leaf-green eyes
  'Reedmouth Village': [hair(4), ...eyes(HAZEL, GREEN)],  // mint
  'Tidewatch Outpost': [hair(2), ...eyes(BLUE, BROWN)],   // navy
  'Wrackhaven Cove': [hair(17), ...eyes(GREEN, BLUE)],    // copper
  'Stillwater Town': [hair(8), ...eyes(BLUE, GREEN)],     // sky
  'Thistledown Station': [hair(14), ...eyes(VIOLET, GREEN)],// rose
  'Lanternhollow Town': [hair(11), ...eyes(AMBER, RED)],  // gold
  'Emberfold Village': [hair(16), ...eyes(RED, AMBER)],   // ember
  'Highcrag Hold': [hair(21), ...eyes(BROWN, AMBER)],     // olive
  'Cloudharbor Town': [hair(9), ...eyes(BLUE, BROWN)],    // snow
  'Windrest Camp': [hair(5), ...eyes(HAZEL, BROWN)],      // orange
  'Summit Lodge': [hair(1), ...eyes(BROWN, BLUE)],        // platinum
  'Hollowmere Town': [hair(18), ...eyes(BLUE, GREEN)],    // peach
  'Bellcourt Abbey': [hair(22), ...eyes(AMBER, VIOLET)],  // plum
  'Willowmere Village': [hair(10), ...eyes(GREEN, HAZEL)],// chestnut
  'Duskmeadow Hamlet': [hair(6), ...eyes(VIOLET, RED)],   // crimson
  'Nullhaven Refuge': [hair(19), ...eyes(VIOLET, AMBER)], // void
  'Ashen Gate Fort': [hair(20), ...eyes(BROWN, RED)],     // ash
};

const STORE = 'archer-game:looks-unlocked';
let unlocked: Set<string> | null = null;
const key = (k: keyof Look, i: number): string => `${k}:${i}`;
function load(): Set<string> {
  if (!unlocked) {
    try { unlocked = new Set((JSON.parse(localStorage.getItem(STORE) ?? '[]') as unknown[]).filter((v): v is string => typeof v === 'string')); }
    catch { unlocked = new Set(); }
  }
  return unlocked;
}

/** Is this option basic (everyone has it)? Body, skin and outfit always are. */
export const isBasic = (k: keyof Look, i: number): boolean => BASIC[k] === undefined || i < BASIC[k]!;

/** Has this player unlocked this option (or is it basic)? */
export const isUnlocked = (k: keyof Look, i: number): boolean => isBasic(k, i) || load().has(key(k, i));

/** Is this one of the town's own extras? */
export const townOffers = (town: string | null, k: keyof Look, i: number): boolean =>
  !!town && !!TOWN_LOOKS[town]?.some((e) => e.k === k && e.i === i);

/** What a stylist can give you: everything unlocked, plus the town's own extras. */
export const offeredAt = (town: string | null) => (k: keyof Look, i: number): boolean => isUnlocked(k, i) || townOffers(town, k, i);

/** Visiting a town's stylist unlocks its extras for good. Returns how many were new. */
export function unlockTown(town: string): number {
  const s = load();
  let n = 0;
  for (const e of TOWN_LOOKS[town] ?? []) if (!s.has(key(e.k, e.i))) { s.add(key(e.k, e.i)); n++; }
  if (n) try { localStorage.setItem(STORE, JSON.stringify([...s])); } catch { /* no storage */ }
  return n;
}

/** Forget every unlock (tests). */
export function clearUnlocks(): void { load().clear(); try { localStorage.removeItem(STORE); } catch { /* no storage */ } }
