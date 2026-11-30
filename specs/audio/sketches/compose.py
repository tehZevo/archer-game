"""Sketch three candidate main themes for the archer game.

Everything (classical guitar, flute lead with dynamics, bass, drums, piano, pad)
goes into one MIDI file that the game's bake SoundFont (FluidR3_GM) renders.
"""
import math
import os
import struct
import sys

RATE = 48000
PPQ = 480

# ---------------------------------------------------------------- music data
# notes: (midi, beats) ; midi None = rest. beats are quarter notes.
# chords: one per bar, (root midi in octave 3, 'maj'|'min')

THEMES = {
    'a-rising-wind': dict(
        title='Rising Wind (D major, 100 bpm)', bpm=100, beats_per_bar=4,
        chords=[(50, 'maj'), (57, 'maj'), (59, 'min'), (55, 'maj'),
                (50, 'maj'), (57, 'maj'), (55, 'maj'), (57, 'maj'), (50, 'maj')],
        lead=[(74, 1), (76, .5), (78, .5), (81, 2),
              (83, 1), (81, 1), (78, 1), (76, 1),
              (78, 1.5), (76, .5), (74, 1), (71, 1),
              (74, 3), (None, 1),
              (74, 1), (76, .5), (78, .5), (81, 1), (86, 1),
              (85, 1.5), (83, .5), (81, 2),
              (83, 1), (81, 1), (79, 1), (78, 1),
              (76, 3), (None, 1),
              (74, 4)],
        flute_from_bar=4,
        feel='straight'),
    'b-feather-lilt': dict(
        title='Feather Lilt (G lydian, 6/8)', bpm=132, beats_per_bar=3,  # 6/8 counted in quarters: 3 per bar
        chords=[(55, 'maj'), (57, 'maj'), (52, 'min'), (48, 'maj'),
                (55, 'maj'), (57, 'maj'), (48, 'maj'), (50, 'maj'), (55, 'maj')],
        lead=[(74, 1), (79, .5), (81, 1), (83, .5),
              (85, 1.5), (83, 1), (81, .5),
              (83, 1), (79, .5), (76, 1.5),
              (76, 1), (74, .5), (76, 1.5),
              (74, 1), (79, .5), (81, 1), (83, .5),
              (85, 1), (86, .5), (88, 1.5),
              (86, 1), (83, .5), (79, 1), (76, .5),
              (81, 3),
              (79, 3)],
        flute_from_bar=4,
        feel='lilt'),
    'c-skyward': dict(
        title='Skyward (A dorian, 112 bpm)', bpm=112, beats_per_bar=4,
        chords=[(57, 'min'), (50, 'maj'), (48, 'maj'), (55, 'maj'),
                (57, 'min'), (50, 'maj'), (53, 'maj'), (55, 'maj'), (57, 'min')],
        lead=[(69, .5), (72, .5), (74, .5), (76, 1.5), (81, 1),
              (78, 1.5), (76, .5), (74, 1), (76, 1),
              (79, 1), (76, 1), (72, 1), (74, 1),
              (74, 1.5), (71, .5), (67, 2),
              (69, .5), (72, .5), (74, .5), (76, 1.5), (81, 1),
              (83, 1.5), (81, .5), (78, 1), (81, 1),
              (84, 1), (81, 1), (77, 1), (72, 1),
              (74, 1), (76, 1), (79, 1), (83, 1),
              (81, 4)],
        flute_from_bar=4,
        feel='drive'),
}


def triad(root, q):
    return [root, root + (4 if q == 'maj' else 3), root + 7]


# ---------------------------------------------------------------- MIDI writer
def vlq(n):
    out = [n & 0x7F]
    n >>= 7
    while n:
        out.append((n & 0x7F) | 0x80)
        n >>= 7
    return bytes(reversed(out))


def track(events):
    """events: list of (tick, bytes) -> MTrk chunk"""
    events.sort(key=lambda e: (e[0], e[1][0] & 0xF0 == 0x90))  # offs before ons
    data, last = b'', 0
    for t, ev in events:
        data += vlq(t - last) + ev
        last = t
    data += vlq(0) + b'\xFF\x2F\x00'
    return b'MTrk' + struct.pack('>I', len(data)) + data


def ticks(beats):
    return int(round(beats * PPQ))


# semitones to move the guitar by (GTR_SHIFT=-12 for an octave down)
GTR_SHIFT = int(os.environ.get('GTR_SHIFT', 0))


def band_midi(th, path):
    bpb = th['beats_per_bar']
    bars = len(th['chords'])
    floor = th['chords'][0][0] - 12  # the lowest bass note: the first one
    tempo = int(60_000_000 / th['bpm'])
    meta = [(0, b'\xFF\x51\x03' + struct.pack('>I', tempo)[1:])]
    guitar, flute, bass, drums, piano, pad = [], [], [], [], [], []

    def note(lst, ch, t, dur, n, v):
        lst.append((ticks(t), bytes([0x90 | ch, n, v])))
        lst.append((ticks(t + dur), bytes([0x80 | ch, n, 0])))

    # programs (0-based GM): nylon guitar 24, flute 73, fingered bass 33,
    # acoustic grand piano 0, warm pad 89
    guitar.append((0, bytes([0xC0, 24])))
    flute.append((0, bytes([0xC1, 73])))
    bass.append((0, bytes([0xC2, 33])))
    piano.append((0, bytes([0xC4, 0])))
    pad.append((0, bytes([0xC5, 89])))
    piano.append((0, bytes([0xB4, 7, 78])))
    pad.append((0, bytes([0xB5, 7, 74])))
    piano.append((0, bytes([0xB4, 91, 60])))
    pad.append((0, bytes([0xB5, 91, 80])))
    for ch, vol in ((0, 96), (1, 84), (2, 92), (9, 80)):
        (guitar if ch == 0 else flute if ch == 1 else bass if ch == 2 else drums).append(
            (0, bytes([0xB0 | ch, 7, vol])))
    # a little reverb on everything
    for lst, ch in ((guitar, 0), (flute, 1), (bass, 2), (drums, 9)):
        lst.append((0, bytes([0xB0 | ch, 91, 50])))

    feel = th['feel']
    for b, (root, q) in enumerate(th['chords']):
        t0 = b * bpb
        tones = triad(root, q)
        last = b == bars - 1
        # guitar: arpeggio (8ths), or a held strum on the last bar
        if last:
            for i, n in enumerate([tones[0] - 12, tones[2] - 12, tones[0], tones[1], tones[2]]):
                note(guitar, 0, t0 + i * 0.06, bpb, n + GTR_SHIFT, 78)
        else:
            pat = [tones[0] - 12, tones[2] - 12, tones[0], tones[1], tones[2], tones[1], tones[0], tones[2] - 12]
            steps = int(bpb * 2)
            for i in range(steps):
                note(guitar, 0, t0 + i * 0.5, 0.9, pat[i % len(pat)] + GTR_SHIFT, 70 if i % 2 else 82)
        # piano: light chords on the main beats, from bar 2 (a held chord to end)
        voicing = [tones[0] + 12, tones[1] + 12, tones[2] + 12]
        if last:
            for n in [tones[0]] + voicing:
                note(piano, 4, t0, bpb, n, 66)
        elif b > 0:
            hits = [0, 1.5] if feel == 'lilt' else [0, 2] if feel == 'straight' else [0, 1.5, 2.5]
            for h in hits:
                for n in voicing:
                    note(piano, 4, t0 + h, 0.9 if feel == 'drive' else 1.4, n, 58 if h else 66)
        # bass
        # bass: the root held for the bar, an octave under the chord, but never
        # below the song's first bass note (lower ones get lost in the mix);
        # the 4/4 themes walk in on the 5th at the bar's end
        r = root - 12
        while r < floor:
            r += 12
        if last or feel == 'lilt':
            note(bass, 2, t0, bpb - 0.05, r, 96)
        else:
            note(bass, 2, t0, bpb - 0.55, r, 96)
            note(bass, 2, t0 + bpb - 0.5, 0.45, r + 7, 80)
        # drums (GM: 36 kick, 37 side stick, 38 snare, 42 closed hat, 49 crash)
        if b == 0:
            continue  # first bar: guitar and lead alone, the band comes in on bar 2
        if last:
            note(drums, 9, t0, 1, 36, 90)
            note(drums, 9, t0, 2, 49, 70)
            continue
        if feel == 'lilt':
            note(drums, 9, t0, .2, 36, 88)
            note(drums, 9, t0 + 1.5, .2, 37, 70)
            for i in range(6):
                note(drums, 9, t0 + i * .5, .1, 42, 50 if i % 3 else 64)
        else:
            snare = 38 if feel == 'drive' else 37
            note(drums, 9, t0, .2, 36, 92)
            note(drums, 9, t0 + 1.5, .2, 36, 74)
            note(drums, 9, t0 + 1, .2, snare, 76)
            note(drums, 9, t0 + 3, .2, snare, 76)
            for i in range(8):
                note(drums, 9, t0 + i * .5, .1, 42, 46 if i % 2 else 60)
        if b == 4:
            note(drums, 9, t0, 1, 49, 60)

    # pad: each bar's chord, an octave above the guitar's arpeggio (so it isn't
    # buried under it). A note the next chord shares is held across the bar
    # line rather than struck again; the rest overlap the next chord by
    # PAD_OVERLAP, so it never gaps; the last chord rings on for PAD_TAIL bars.
    # Its swell follows the 4-bar phrases, not each bar.
    PAD_OVERLAP, PAD_TAIL = 0.5, 2
    held = {}
    for b, (root, q) in enumerate(th['chords']):
        tones = triad(root, q)
        now = [tones[0] + 12, tones[1] + 12, tones[2] + 12, tones[1] + 24]
        nxt = set()
        if b + 1 < bars:
            nt = triad(*th['chords'][b + 1])
            nxt = {nt[0] + 12, nt[1] + 12, nt[2] + 12, nt[1] + 24}
        for n in now:
            held.setdefault(n, b * bpb)
        for n in [n for n in held if n not in nxt]:
            start = held.pop(n)
            end = (b + 1) * bpb + (PAD_TAIL * bpb if b == bars - 1 else PAD_OVERLAP)
            note(pad, 5, start, end - start, n, 84)
    total_b = (bars + PAD_TAIL) * bpb
    for k in range(int(total_b * 4)):
        tt = k / 4
        u = (tt % (4 * bpb)) / (4 * bpb)              # through each 4-bar phrase
        lvl = 92 + 20 * math.sin(math.pi * u)
        if tt > bars * bpb:                           # the tail fades out
            lvl *= max(0.2, 1 - (tt - bars * bpb) / (PAD_TAIL * bpb))
        pad.append((ticks(tt), bytes([0xB5, 11, int(lvl)])))

    # the lead: flute, with dynamics on CC11 (expression). Velocity sets each
    # note's attack; expression shapes the line: an arc over each phrase
    # (rests split phrases), a little more on higher notes, a swell and taper
    # on held notes, the second half a touch stronger, and a fade on the last note.
    flute.append((0, bytes([0xB1, 7, 104])))
    flute.append((0, bytes([0xB1, 91, 64])))
    notes = th['lead']
    starts, t = [], 0.0
    for n, d in notes:
        starts.append(t)
        t += d
    phrases, cur = [], []
    for i, (n, d) in enumerate(notes):
        if n is None:
            if cur:
                phrases.append(cur)
                cur = []
        else:
            cur.append(i)
    if cur:
        phrases.append(cur)
    half = len(th['chords']) * bpb / 2
    for ph in phrases:
        p0, p1 = starts[ph[0]], starts[ph[-1]] + notes[ph[-1]][1]
        lo, hi = min(notes[i][0] for i in ph), max(notes[i][0] for i in ph)
        for i in ph:
            n, d = notes[i]
            t0 = starts[i]
            final = i == len(notes) - 1
            height = (n - lo) / max(1, hi - lo)
            # breath: a hair between notes, a real breath at a phrase end
            gap = 0.0 if final else (0.22 if i == ph[-1] else min(0.06, d * 0.15))
            vel = 68 + 22 * height + (6 if t0 >= half else 0)
            note(flute, 1, t0, d - gap, n, int(min(110, vel)))
            k = 0.0
            while k < d - gap + 1e-9:
                tt = t0 + k
                pos = (tt - p0) / max(1e-6, p1 - p0)
                lvl = 78 + 22 * math.sin(math.pi * (pos * 0.9 + 0.05)) + 8 * height + (6 if tt >= half else 0)
                if d >= 1.5:  # held note: swell up, then taper off
                    u = k / d
                    lvl += 10 * math.sin(math.pi * u / 1.2) if u < 0.6 else 10 - 22 * (u - 0.6) / 0.4
                if final:     # the last note fades away
                    lvl *= max(0.25, 1 - 0.75 * k / d)
                flute.append((ticks(tt), bytes([0xB1, 11, int(max(30, min(127, lvl)))])))
                k += 1 / 16

    chunks = [track(meta), track(guitar), track(flute), track(bass), track(drums), track(piano), track(pad)]
    head = b'MThd' + struct.pack('>IHHH', 6, 1, len(chunks), PPQ)
    with open(path, 'wb') as f:
        f.write(head + b''.join(chunks))


if __name__ == '__main__':
    out = sys.argv[1]
    suffix = sys.argv[2] if len(sys.argv) > 2 else ''
    for name, th in THEMES.items():
        band_midi(th, f'{out}/{name}{suffix}.mid')
        print(name, '-', th['title'])
