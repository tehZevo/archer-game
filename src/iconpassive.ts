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
  // Precision: a crosshair
  'precision': [
    '....g.....',
    '...GgG....',
    '..G.g.G...',
    '.G.....G..',
    'gggg.gggg.',
    '.G.....G..',
    '..G.g.G...',
    '...GgG....',
    '....g.....',
    '..........',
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
  // Power Surge: a lightning bolt
  'power-surge': [
    '......rr..',
    '.....rr...',
    '....rr....',
    '...rrrrr..',
    '.....rr...',
    '....rr....',
    '...rr.....',
    '..rrrrr...',
    '....rr....',
    '...r......',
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
};
