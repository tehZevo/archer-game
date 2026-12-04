import type { StatusKind } from './types';

/** Glyphs for the status effects on you, shown in the HUD's buffs row like a
 *  skill's buff. 10x10, in iconpal.ts's colours, on the skill icons' frame
 *  (see icons.ts). */
export const STATUS_GLYPHS: Record<StatusKind, string[]> = {
  // Poison: a green drop with a shine
  poison: [
    '....EE....',
    '....EE....',
    '...EeeE...',
    '...EeeE...',
    '..Ee.eeE..',
    '.Ee.eeeeE.',
    '.Ee.eeeeE.',
    '.EeeeeeeE.',
    '..EeeeeE..',
    '...EEEE...',
  ],
  // Burn: twin orange flames, no gold heart (that's Fervor's flame)
  burn: [
    '...R......',
    '..RR...R..',
    '..RrR..RR.',
    '.RrrR.RrR.',
    '.RrrRRrrR.',
    'RrrrrRrrrR',
    'RrrrrrrrrR',
    'RrrrrrrrrR',
    '.RrrrrrrR.',
    '..RRRRRR..',
  ],
  // Chill: a snowflake
  chill: [
    '..........',
    '....I.....',
    '.I..I..I..',
    '..I.I.I...',
    '...iIi....',
    'IIIIiIIII.',
    '...iIi....',
    '..I.I.I...',
    '.I..I..I..',
    '....I.....',
  ],
};
