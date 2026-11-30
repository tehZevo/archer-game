// Sketches: render a MIDI file straight through with the bake's SoundFont, to WAV.
import { readFileSync, writeFileSync } from 'node:fs';
import { audioToWav, BasicMIDI, SoundBankLoader, SpessaSynthProcessor, SpessaSynthSequencer } from 'spessasynth_core';
import { soundFont } from '../../../scripts/soundfonts';

const RATE = 48_000, BLOCK = 128;
async function main(): Promise<void> {
  const sf = await soundFont();
  for (const [inp, out] of [process.argv.slice(2)].flatMap((a) => { const r: [string, string][] = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; })) {
    const mid = new Uint8Array(readFileSync(inp));
    const midi = BasicMIDI.fromArrayBuffer(mid.buffer.slice(mid.byteOffset, mid.byteOffset + mid.byteLength) as ArrayBuffer);
    const synth = new SpessaSynthProcessor(RATE, { eventsEnabled: false });
    synth.soundBankManager.addSoundBank(SoundBankLoader.fromArrayBuffer(sf.buffer.slice(sf.byteOffset, sf.byteOffset + sf.byteLength) as ArrayBuffer), 'main');
    await synth.ready;
    synth.setSystemParameter('autoAllocateVoices', true);
    const seq = new SpessaSynthSequencer(synth);
    seq.skipToFirstNoteOn = false;
    seq.loadNewSongList([midi]);
    seq.loopCount = 0;
    seq.play();
    const total = Math.round((midi.duration + 2.5) * RATE), left = new Float32Array(total), right = new Float32Array(total);
    for (let at = 0; at < total; at += BLOCK) { seq.processTick(); synth.process(left, right, at, Math.min(BLOCK, total - at)); }
    writeFileSync(out, new Uint8Array(audioToWav([left, right], RATE, { normalizeAudio: !process.env.RAW, loop: undefined, metadata: {} })));
    console.log('rendered', out, midi.duration.toFixed(1) + 's');
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
