import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

/* The SoundFont the music bake renders with. It's bake-only (never shipped)
   and too big to commit, so it's fetched once from a pinned URL, checked
   against its SHA-256, and cached in .cache/soundfonts (gitignored). Its
   Debian package is unpacked with the system's ar and tar. */

export interface SoundFont {
  /** The file it's cached as. */
  file: string;
  url: string;
  /** SHA-256 of what's downloaded (the .deb, for a Debian package). */
  sha256: string;
  /** For a Debian package: the SoundFont's path inside its data archive. */
  inDeb?: string;
}

/** The SoundFont the music is rendered with: FluidR3_GM (MIT), from
 *  Debian's fluid-soundfont-gm package (credited in the README). */
export const SOUNDFONT: SoundFont = {
  file: 'FluidR3_GM.sf2',
  url: 'http://deb.debian.org/debian/pool/main/f/fluid-soundfont/fluid-soundfont-gm_3.1-6_all.deb',
  sha256: '9965fbcc6acee17d6f72b685d28c7f968ec64eba14645445b476d5c6cc2eee4c',
  inDeb: './usr/share/sounds/sf2/FluidR3_GM.sf2',
};

const CACHE = '.cache/soundfonts';
const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');

/** The SoundFont's bytes, downloading (and checking) it the first time. */
export async function soundFont(): Promise<Uint8Array> {
  const sf = SOUNDFONT;
  const path = `${CACHE}/${sf.file}`;
  if (!existsSync(path)) {
    mkdirSync(CACHE, { recursive: true });
    console.log(`downloading ${sf.file}...`);
    const res = await fetch(sf.url);
    if (!res.ok) throw new Error(`${sf.url}: ${res.status}`);
    const got = new Uint8Array(await res.arrayBuffer());
    if (sha(got) !== sf.sha256) throw new Error(`${sf.url}: SHA-256 mismatch (got ${sha(got)})`);
    if (sf.inDeb) {
      // a .deb is an ar archive; the SoundFont is in its data.tar.xz
      const deb = `${CACHE}/${sf.file}.deb`;
      writeFileSync(deb, got);
      execFileSync('sh', ['-c', `ar p "${deb}" data.tar.xz | tar -xJO "${sf.inDeb}" > "${path}.part"`]);
      renameSync(`${path}.part`, path);
    } else writeFileSync(path, got);
  }
  return new Uint8Array(readFileSync(path));
}

/** What a track was rendered from: its MIDI and the SoundFont (by its pinned
 *  hash), so a changed MIDI shows up as a stale render (see test/music.test.ts). */
export const sourceHash = (mid: Uint8Array): string =>
  createHash('sha256').update(mid).update(SOUNDFONT.sha256).digest('hex').slice(0, 16);
