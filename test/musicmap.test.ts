import { describe, expect, it } from 'vitest';
import index from '../assets/music/music.json';
import { AREA_TRACK, PLACE_TRACKS, TITLE_TRACK, TOWN_TRACK, trackFor } from '../src/musicmap';
import { isTownId, pathById } from '../src/world';

const TOWN = { town: 'saltwick' };
const FLOOR = { path: 'shore', floor: 1 };
const BOSS_FLOOR = { path: 'shore', floor: 3 };

describe('music by place', () => {
  it('the title screen plays the title track', () => {
    expect(trackFor({ place: TOWN, title: true, boss: false })).toBe(TITLE_TRACK);
  });

  it('the title track is the main theme', () => {
    expect(TITLE_TRACK).toBe('skyward');
  });

  it('a town with no track of its own plays the town theme', () => {
    expect(trackFor({ place: TOWN, title: false, boss: false })).toBe(TOWN_TRACK);
  });

  it('an area floor with no track of its own plays the area fallback', () => {
    expect(trackFor({ place: FLOOR, title: false, boss: false })).toBe(AREA_TRACK);
  });

  it('a boss floor with no boss track yet plays the area fallback while the boss stands', () => {
    expect(trackFor({ place: BOSS_FLOOR, title: false, boss: true })).toBe(AREA_TRACK);
  });

  it('every track the table points to is baked', () => {
    const missing = Object.values(PLACE_TRACKS).filter((t) => !(t in index.tracks));
    expect(missing).toEqual([]);
  });

  it('every place in the table is a real town or path', () => {
    const unknown = Object.keys(PLACE_TRACKS).filter((id) => !isTownId(id) && !pathById(id));
    expect(unknown).toEqual([]);
  });
});
