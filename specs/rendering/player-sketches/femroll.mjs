// Her roll, as his (roll.mjs) on her: the same ball under her head, her long
// hair swept out behind her back past the mantle, the lock over her shoulder
// tucked short. Her head sits where his does.
import { poke } from './png.mjs';
import { HEAD_DY, HEAD_F, LASHES, PAL } from './fem.mjs';
import { FEMALE } from './hair.mjs';
import { BACK, BODY, FRONT, quarterTurn, stackSquare, W, H, OX, OY } from './roll.mjs';
export { PAL, W, H, OX, OY };

/** Her head's offset (her head rows sit HEAD_DY + 1 under his): his place in the ball. */
export const HEAD_AT = [0, 3];
export const ROLL = {
  body: [-1, 9, BODY], back: BACK, front: FRONT, head: HEAD_AT,
  hands: [[17, 18], [16, 21]],
  hair: 'tuck',
};

/** Her eyes shut, under the lashes (as her idle's blink). */
const BLINK = [[9, 7, 's'], [10, 8, 'ss'], [10, 12, 'ss'], [11, 7, 'oooss'], [11, 12, 'ooo'], [12, 8, 'ss'], [12, 12, 'ss']];
const withHead = ([x, y, rows], [dx, dy]) => [x + dx, y + HEAD_DY + dy, rows];
const { body, back, front, head } = ROLL, hair = FEMALE[0][ROLL.hair];
const first = stackSquare([
  withHead(hair.back, head), back, body, withHead([0, 0, poke(HEAD_F, BLINK)], head), withHead(hair.front, head), front,
]);
export const FRAMES = [first, quarterTurn(first), quarterTurn(quarterTurn(first)), quarterTurn(quarterTurn(quarterTurn(first)))];
export const MS = FRAMES.map(() => 1000 / 12);
export const NAME = 'Roll (female)';
