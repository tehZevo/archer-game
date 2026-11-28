import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import index from '../assets/music/music.json';
import { sourceHash } from '../scripts/soundfonts';

// Music is only re-rendered by hand (npm run bake:music -- <track>), so these
// catch a MIDI that was edited without re-rendering its track.
describe('baked music', () => {
  for (const [track, info] of Object.entries(index.tracks)) {
    const mid = new Uint8Array(readFileSync(`assets/music/${track}.mid`));
    it(`${track} was rendered from its current MIDI`, () => {
      expect(sourceHash(mid)).toBe(info.source);
    });

    it(`${track} loops after it starts`, () => {
      expect(info.loopEnd).toBeGreaterThan(info.loopStart);
    });
  }
});
