import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { audioToWav, BasicMIDI, SoundBankLoader, SpessaSynthProcessor, SpessaSynthSequencer } from 'spessasynth_core';
import { SOUNDFONT, sourceHash, soundFont } from './soundfonts';

/* npm run bake:music -- <track> [...]: render the named tracks'
   assets/music/<track>.mid with the SoundFont (soundfonts.ts) to
   assets/music/<track>.opus, and record their loop points and source
   hashes in assets/music/music.json (read by src/music.ts).

   Only the tracks you name are rendered (there's no "all"), so a bake only
   ever changes the music you meant to. The music test fails on a track whose
   MIDI changed since it was rendered.

   Each MIDI marks its loop with "loopStart" / "loopEnd" markers; anything
   before loopStart is an intro that plays once. The loop is rendered twice
   and the second pass kept, so the notes still ringing as it ends (rendered
   into the start of the second pass) carry across the seam. */

const RATE = 48_000;
/** Synth blocks: events land on block edges, so both passes of a loop that
 *  starts and spans whole blocks render alike. */
const BLOCK = 128;
/** Opus bitrate. */
const KBPS = 64;
/** Peak level everything is normalised to (-1 dBFS). */
const PEAK = 0.89;

interface MusicTrack {
  /** Loop points in seconds (the intro is everything before loopStart). */
  loopStart: number;
  loopEnd: number;
  /** Hash of the MIDI and SoundFont it was rendered from. */
  source: string;
}
interface MusicIndex { tracks: Record<string, MusicTrack> }

const MUSIC_JSON = 'assets/music/music.json';

async function render(mid: Uint8Array, sfBytes: Uint8Array): Promise<{ left: Float32Array; right: Float32Array; loopStart: number; loopLen: number }> {
  const midi = BasicMIDI.fromArrayBuffer(mid.buffer.slice(mid.byteOffset, mid.byteOffset + mid.byteLength) as ArrayBuffer);
  const s0 = Math.round(midi.midiTicksToSeconds(midi.loop.start) * RATE);
  const len = Math.round(midi.midiTicksToSeconds(midi.loop.end) * RATE) - s0;
  if (s0 % BLOCK || len % BLOCK) console.warn(`  loop isn't on ${BLOCK}-sample blocks (start ${s0}, length ${len}): the seam may click`);
  const synth = new SpessaSynthProcessor(RATE, { eventsEnabled: false });
  synth.soundBankManager.addSoundBank(SoundBankLoader.fromArrayBuffer(sfBytes.buffer.slice(sfBytes.byteOffset, sfBytes.byteOffset + sfBytes.byteLength) as ArrayBuffer), 'main');
  await synth.ready;
  synth.setSystemParameter('autoAllocateVoices', true);
  const seq = new SpessaSynthSequencer(synth);
  seq.skipToFirstNoteOn = false; // keep the intro's timing exact from tick 0
  seq.loadNewSongList([midi]);
  seq.loopCount = 1; // the loop plays twice
  seq.play();
  const total = s0 + 2 * len, left = new Float32Array(total), right = new Float32Array(total);
  for (let at = 0; at < total; at += BLOCK) {
    seq.processTick();
    synth.process(left, right, at, Math.min(BLOCK, total - at));
  }
  // the intro, then the second pass of the loop
  const keep = (ch: Float32Array): Float32Array => {
    const out = new Float32Array(s0 + len);
    out.set(ch.subarray(0, s0)); out.set(ch.subarray(s0 + len, s0 + 2 * len), s0);
    return out;
  };
  return { left: keep(left), right: keep(right), loopStart: s0, loopLen: len };
}

async function bake(track: string, index: MusicIndex): Promise<void> {
  const midPath = `assets/music/${track}.mid`;
  if (!existsSync(midPath)) throw new Error(`no ${midPath}`);
  const mid = new Uint8Array(readFileSync(midPath));
  console.log(`${track}: rendering with ${SOUNDFONT.file}...`);
  const { left, right, loopStart, loopLen } = await render(mid, await soundFont());
  let peak = 0;
  for (const ch of [left, right]) for (const v of ch) peak = Math.max(peak, Math.abs(v));
  const gain = PEAK / (peak || 1);
  for (const ch of [left, right]) for (let i = 0; i < ch.length; i++) ch[i] *= gain;
  const wav = `.tmp/${track}.wav`, out = `assets/music/${track}.opus`;
  writeFileSync(wav, new Uint8Array(audioToWav([left, right], RATE)));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', wav, '-c:a', 'libopus', '-b:a', `${KBPS}k`,
    '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', out]);
  console.log(`  -> ${out} (${(left.length / RATE).toFixed(1)}s, loop ${(loopStart / RATE).toFixed(2)}-${((loopStart + loopLen) / RATE).toFixed(2)}s)`);
  index.tracks[track] = { loopStart: loopStart / RATE, loopEnd: (loopStart + loopLen) / RATE, source: sourceHash(mid) };
}

async function main(): Promise<void> {
  const tracks = process.argv.slice(2);
  if (!tracks.length) {
    console.error('usage: npm run bake:music -- <track> [...]   (renders assets/music/<track>.mid)');
    process.exit(1);
  }
  const index: MusicIndex = existsSync(MUSIC_JSON) ? JSON.parse(readFileSync(MUSIC_JSON, 'utf8')) : { tracks: {} };
  for (const t of tracks) await bake(t, index);
  index.tracks = Object.fromEntries(Object.entries(index.tracks).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(MUSIC_JSON, JSON.stringify(index, null, 2) + '\n');
}
main().catch((e) => { console.error(e); process.exit(1); });
