import type { SkillKey } from './types';

/** Glyphs for the passive skills. 10x10, in iconpal.ts's colours (see icons.ts). */
export const PASSIVE_GLYPHS: Partial<Record<SkillKey, string[]>> = {
  // Twin Echoes: an arrow with a ghosted twin firing behind it
  'twin-echoes': [
    '.......aa.',
    '......aaa.',
    '.....xaa..',
    '....x.....',
    '...x......',
    '..x.......',
    '.y....yy..',
    'yy...yyy..',
    '.y..y.....',
    '...y......',
  ],
  // Haste: an arrowhead with speed lines trailing it
  'haste': [
    '..........',
    '.......g..',
    'aaa.....g.',
    'AAAAxxxxgg',
    'aaa.....g.',
    '.......g..',
    '..........',
    '.AAA......',
    '..........',
    '..........',
  ],
  // Acrobatics: a rope ladder
  'acrobatics': [
    '...LLLL...',
    '...L..L...',
    '...LLLL...',
    '...L..L...',
    '...LLLL...',
    '...L..L...',
    '...LLLL...',
    '...L..L...',
    '...LLLL...',
    '...L..L...',
  ],
  // Fervor: a flame
  'fervor': [
    '....R.....',
    '...RR..R..',
    '...RRRRR..',
    '..RRrRRR..',
    '.RRrrrRRR.',
    '.RrrgrrRR.',
    '.RrgggrrR.',
    '.RrgggrrR.',
    '..RrgrrR..',
    '...RRRR...',
  ],
  // Nimble: a boot (quick on her feet)
  'nimble': [
    '..........',
    '.......aa.',
    '......aaa.',
    '.....aaa..',
    '....aaa...',
    '...aaa....',
    '..aaaa....',
    '.aaaaaaa..',
    '.aaaaaaa..',
    '.aaaaaa...',
  ],
  // Aqua Barrier: a round, glossy shield bubble with a highlight
  'aqua-barrier': [
    '...aaaa...',
    '..a....a..',
    '.a.xx...a.',
    'a.x......a',
    'a.x......a',
    'a........a',
    'a.......Aa',
    '.a.....AA.',
    '..aAAAAA..',
    '...aaaa...',
  ],
  // Kindling: an arrow with an ember catching on its head (burn feeds Fervor)
  'kindling': [
    '..........',
    '......R...',
    '.....RR.R.',
    '.....RrRR.',
    '....RrgrR.',
    '....RgggR.',
    'g....RgRa.',
    'gg.xxxxxaa',
    'g...r...a.',
    '..r.......',
  ],
};
