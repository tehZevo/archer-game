"""Skyward, the main theme: the full track behind assets/music/skyward.mid.

The sketch (../sketches/c-skyward) written out to an intro and a loop, for
the main theme's band: nylon guitar, flute, bass, piano, warm pad and drums.

    intro  8 bars  the theme's chords: guitar alone, then bass, pad with
                   piano and hats, then the drums      (plays once)
    A      8 bars  the theme, the leitmotif in its first bar, hanging on D
                   into B (plays once)
    -- loopStart --
    B      8 bars  F G Em Am F G E E: the motif from F, half-time drums
    A2     8 bars  the theme again, hanging on D into the breakdown
    C      8 bars  breakdown: no drums, the piano plays the motif mirrored,
                   twice (the second time over soft chords, its end
                   rising), and the drums build back in
    A3     8 bars  the theme in full (as A), hanging on D into B
    -- loopEnd --

Run from the repo root: python3 specs/audio/tracks/skyward.py
then npm run bake:music -- skyward
"""
import math
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', 'sketches'))

from compose import PPQ, THEMES, ticks, track, triad  # noqa: E402
from variants import MINOR, Song, bass_root, motif  # noqa: E402

# 536000 us per beat (~111.94 bpm): a beat is exactly 201 render blocks of
# 128 samples at 48 kHz, so the loop points land on block edges (no click)
TEMPO_US = 536_000
BPB = 4
OUT = os.path.join(HERE, '..', '..', '..', 'assets', 'music', 'skyward.mid')

Am, D, C, G, F, Em, E = (57, 'min'), (50, 'maj'), (48, 'maj'), (55, 'maj'), (53, 'maj'), (52, 'min'), (52, 'maj')

SECTIONS = [
    ('intro', [Am, D, C, G, Am, D, F, G]),
    ('A', [Am, D, C, G, Am, D, F, G]),
    ('B', [F, G, Em, Am, F, G, E, E]),
    ('A2', [Am, D, C, G, Am, D, F, G]),
    ('C', [Am, F, C, G, Am, F, C, G]),
    ('A3', [Am, D, C, G, Am, D, F, G]),
]
LOOP_FROM = 'B'

THEME = THEMES['c-skyward']['lead'][:-1]  # the sketch's 8 bars, without its closing note


def bars_of(notes, n):
    """The first n bars (4 beats each) of a melody."""
    out, t = [], 0.0
    for nd in notes:
        if t >= n * BPB - 1e-9:
            break
        out.append(nd)
        t += nd[1]
    return out


def flick(notes, at, up=1, into=.75):
    """On the held note starting at beat `at`: `into` beats in, a quick step
    `up` semitones (an eighth long) and back down."""
    out, t = [], 0.0
    for n, d in notes:
        if abs(t - at) < 1e-9 and n is not None:
            out += [(n, into), (n + up, .25), (n, d - into - .25)]
        else:
            out.append((n, d))
        t += d
    return out


# the theme's end doesn't climb into what follows: bar 7 dips to C as the
# sketch did, then steps up to D and holds it through bar 8, hanging over G
THEME = THEME[:-5] + [(72, 1), (74, 4)]
# bar 4's held D, near its end before the walk down: a flick up to E
THEME = flick(THEME, 12, up=2, into=1.0)
A_LEAD = A3_LEAD = THEME
B_LEAD = (motif(57, MINOR, start_step=5)                      # F A B C F
          + [(79, 1.5), (77, .5), (74, 2)]
          + [(76, 1), (79, 1), (83, 1.5), (81, .5)]
          + [(81, 3), (None, 1)]
          + motif(57, MINOR, start_step=5)[:4] + [(76, 1)]
          + [(79, 1), (77, 1), (76, 1), (74, 1)]
          + [(71, 1.5), (74, .5), (76, 1), (80, 1)]
          + [(83, 3), (None, 1)])
B_LEAD = flick(B_LEAD, 10, up=1, into=1.0)    # bar 3's held B, near its end, up to C
B_LEAD = flick(B_LEAD, 28, up=2)              # bar 8's long B, between its first two beats, up to C#
A2_LEAD = (bars_of(THEME, 6)
           + [(84, 1), (81, 1), (77, 1), (76, 1)]
           + [(74, 4)])                               # hanging on D into the breakdown
A2_LEAD = flick(A2_LEAD, 20)                  # the high B in bar 6, up to C
C_PIANO = (motif(81, MINOR, invert=True)                      # A F E D A: the motif mirrored
           + [(72, 2), (69, 2)]
           + motif(69, MINOR, start_step=4, invert=True)      # E C B A E
           + [(67, 2), (71, 2)])
C_PIANO2 = (motif(81, MINOR, invert=True)                     # the second time: the same
            + [(72, 1), (74, 1), (72, 2)]                     # with a turn in bar 2
            + motif(69, MINOR, start_step=4, invert=True)
            + [(71, 1), (74, 1), (79, 2)])                    # and its end rising into A3


class Track(Song):
    def write(self, path, loop_start, loop_end):
        meta = [(0, b'\xFF\x51\x03' + struct.pack('>I', TEMPO_US)[1:])]
        for t, name in ((loop_start, b'loopStart'), (loop_end, b'loopEnd')):
            meta.append((ticks(t), b'\xFF\x06' + bytes([len(name)]) + name))
        chunks = [track(meta)] + [track(ev) for _, ev in sorted(self.tracks.items())]
        with open(path, 'wb') as f:
            f.write(b'MThd' + struct.pack('>IHHH', 6, 1, len(chunks), PPQ) + b''.join(chunks))


def build():
    s = Track(60_000_000 / TEMPO_US, BPB)
    GTR, FLUTE, BASS, PIANO, PAD, DR = 0, 1, 2, 4, 5, 9
    s.part(GTR, 24, 96, 50)    # nylon guitar
    s.part(FLUTE, 73, 104, 64)  # flute
    s.part(BASS, 33, 92, 50)   # fingered bass
    s.part(PIANO, 0, 78, 60)   # piano
    s.part(PAD, 89, 74, 80)    # warm pad
    s.part(DR, 0, 80, 50)      # drums

    # the bar list: (section, bar within it, chord)
    bars = [(name, i, ch) for name, chords in SECTIONS for i, ch in enumerate(chords)]
    start_of = {}
    for b, (name, i, _) in enumerate(bars):
        start_of.setdefault(name, b)
    total = len(bars) * BPB
    loop_start = start_of[LOOP_FROM] * BPB

    floor = bass_root(SECTIONS[0][1][0][0], 0)
    for b, (sec, i, (root, q)) in enumerate(bars):
        t0 = b * BPB
        tones = triad(root, q)
        soft = sec == 'C'
        # guitar: the sketch's eighth-note arpeggio throughout (softer in the breakdown)
        pat = [tones[0] - 12, tones[2] - 12, tones[0], tones[1], tones[2], tones[1], tones[0], tones[2] - 12]
        for k in range(8):
            v = 70 if k % 2 else 82
            s.note(GTR, t0 + k * .5, .9, pat[k], v * (.8 if soft else 1))
        if sec == 'intro' and i < 2:
            continue  # the guitar alone
        # bass: the root held, a step to the fifth before the next chord
        # (just the held root in B and the breakdown)
        r = bass_root(root, floor)
        if sec in ('B', 'C') or sec == 'intro':
            s.note(BASS, t0, BPB - .05, r, 92)
        else:
            s.note(BASS, t0, BPB - .55, r, 96)
            s.note(BASS, t0 + BPB - .5, .45, r + 7, 80)
        # piano: offbeat hits in the A sections, held chords in B; in the
        # breakdown the mirrored motif, the second time over soft chords
        voicing = [tones[0] + 12, tones[1] + 12, tones[2] + 12]
        if sec in ('A', 'A2', 'A3') or (sec == 'intro' and i >= 4):
            quiet = .8 if sec == 'intro' else 1
            for h in (0, 1.5, 2.5):
                for n in voicing:
                    s.note(PIANO, t0 + h, .9, n, (58 if h else 66) * quiet)
        elif sec == 'B':
            for n in voicing:
                s.note(PIANO, t0, BPB - .1, n, 60)
        elif sec == 'C' and i >= 4:
            for n in voicing:
                s.note(PIANO, t0, BPB - .1, n, 60)
        drums(s, DR, sec, i, t0, b == len(bars) - 1 or (sec == 'A' and i == 7))

    pad(s, PAD, bars, total)
    for name, notes in (('A', A_LEAD), ('B', B_LEAD), ('A2', A2_LEAD), ('A3', A3_LEAD)):
        s.lead(FLUTE, start_of[name] * BPB, notes, base=78, final_fade=False)
    # the piano's mirrored motif: velocity only (a piano has no swell)
    t = start_of['C'] * BPB
    for n, d in C_PIANO + C_PIANO2:
        s.note(PIANO, t, d * .95, n, 88 if d >= 1.5 else 80)
        t += d
    s.write(OUT, loop_start, total)
    return loop_start, total


def drums(s, DR, sec, i, t0, fill):
    """GM: 36 kick, 38 snare, 42 closed hat, 49 crash, 51 ride."""
    if sec == 'intro':
        if i in (4, 5):  # hats come in with the piano
            for k in range(8):
                s.note(DR, t0 + k * .5, .1, 42, 38 if k % 2 else 48)
        if i == 6:  # then a kick under them
            s.note(DR, t0, .2, 36, 80)
            s.note(DR, t0 + 1.5, .2, 36, 64)
            for k in range(8):
                s.note(DR, t0 + k * .5, .1, 42, 42 if k % 2 else 54)
        if i == 7:  # and a snare run into A
            s.note(DR, t0, .2, 36, 84)
            for k in range(6):
                s.note(DR, t0 + k * .5, .1, 42, 44 if k % 2 else 56)
            for k in range(4):
                s.note(DR, t0 + 3 + k * .25, .2, 38, 60 + k * 8)
        return
    if sec == 'C':
        if i == 6:  # the build: hats creeping back in
            for k in range(8):
                s.note(DR, t0 + k * .5, .1, 42, 36 + k * 4)
        if i == 7:  # a kick, then a snare roll into A3
            s.note(DR, t0, .2, 36, 84)
            for k in range(12):
                s.note(DR, t0 + 1 + k * .25, .2, 38, 50 + k * 4)
        return
    if i == 0:
        s.note(DR, t0, 2, 49, 72)
    if sec == 'B':  # half-time: kick 1 and the "and" of 3, snare on 3, ride
        s.note(DR, t0, .2, 36, 90)
        s.note(DR, t0 + 2.5, .2, 36, 70)
        s.note(DR, t0 + 2, .2, 38, 78)
        for k in range(4):
            s.note(DR, t0 + k, .1, 51, 64 if k % 2 else 74)
        return
    # the sketch's driving groove
    s.note(DR, t0, .2, 36, 92)
    s.note(DR, t0 + 1.5, .2, 36, 74)
    s.note(DR, t0 + 1, .2, 38, 76)
    hats = 6 if fill else 8
    for k in range(hats):
        s.note(DR, t0 + k * .5, .1, 42, 46 if k % 2 else 60)
    if fill:  # into B: a snare run on the last beat
        for k in range(4):
            s.note(DR, t0 + 3 + k * .25, .2, 38, 64 + k * 8)
    else:
        s.note(DR, t0 + 3, .2, 38, 76)


def pad(s, PAD, bars, total):
    """The bar's chord an octave above the guitar: a note the next chord
    shares is held across the bar line, the rest overlap it slightly, and
    the swell follows 4-bar phrases. Starts with the piano (bar 5 of the
    intro); everything ends at the loop's end so it joins seamlessly."""
    OVERLAP = .5
    held = {}
    voice = lambda c: (lambda t: [t[0] + 12, t[1] + 12, t[2] + 12, t[1] + 24])(triad(*c))
    for b in range(4, len(bars)):
        now = voice(bars[b][2])
        nxt = set(voice(bars[b + 1][2])) if b + 1 < len(bars) else set()
        for n in now:
            held.setdefault(n, b * BPB)
        for n in [n for n in held if n not in nxt]:
            start = held.pop(n)
            end = min(total, (b + 1) * BPB + OVERLAP)
            s.note(PAD, start, end - start, n, 84)
    k = 0.0
    while k < total:
        u = (k % (4 * BPB)) / (4 * BPB)
        s.cc(PAD, k, 11, 92 + 20 * math.sin(math.pi * u))
        k += .25


if __name__ == '__main__':
    a, b = build()
    sec = TEMPO_US / 1e6
    print(f'wrote {os.path.normpath(OUT)}: intro to {a * sec:.1f}s, then the loop to {b * sec:.1f}s')
