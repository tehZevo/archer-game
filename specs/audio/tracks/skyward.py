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


FLICK = 1 / 8  # a flick's length, in beats


def flick(notes, at, up=1, into=.75):
    """On the held note starting at beat `at`: `into` beats in, a quick step
    `up` semitones (FLICK long) and back down."""
    out, t = [], 0.0
    for n, d in notes:
        if abs(t - at) < 1e-9 and n is not None:
            out += [(n, into), (n + up, FLICK), (n, d - into - FLICK)]
        else:
            out.append((n, d))
        t += d
    return out


# the theme's end doesn't climb into what follows: bar 7 dips to C as the
# sketch did, then steps up to D and holds it through bar 8, hanging over G
THEME = THEME[:-5] + [(72, 1), (74, 4)]
# bar 4's held D, near its end before the walk down: a flick up to E
THEME = flick(THEME, 12, up=2)
A_LEAD = A3_LEAD = THEME
B_LEAD = (motif(57, MINOR, start_step=5)                      # F A B C F
          + [(79, 1.5), (77, .5), (74, 2)]
          + [(76, 1), (79, 1), (83, 1.5), (81, .5)]
          + [(81, 3), (None, 1)]
          + motif(57, MINOR, start_step=5)[:4] + [(76, 1)]
          + [(79, 1), (77, 1), (76, 1), (74, 1)]
          + [(71, 1.5), (74, .5), (76, 1), (80, 1)]
          + [(83, 3), (None, 1)])
B_LEAD = flick(B_LEAD, 10, up=1)              # bar 3's held B, near its end, up to C
A2_LEAD = (bars_of(THEME, 6)
           + [(84, 1), (81, 1), (77, 1), (76, 1)]
           + [(74, 4)])                               # hanging on D into the breakdown
C_PIANO = (motif(81, MINOR, invert=True)                      # A F E D A: the motif mirrored
           + [(72, 4)]
           + motif(69, MINOR, start_step=4, invert=True)      # E C B A E
           + [(67, 2), (71, 2)])
C_PIANO2 = (motif(81, MINOR, invert=True)                     # the second time: the same
            + [(72, 1), (74, 3)]                              # with a step up in bar 2
            + motif(69, MINOR, start_step=4, invert=True)
            + [(71, 1), (74, 1), (79, 2)])                    # and its end rising into A3


# alt only: a piano countermelody under B's flute, moving where the flute
# holds and against its direction where it moves
B_COUNTER = ([(69, 2), (67, 1), (65, 1)] + [(62, 2), (67, 1), (71, 1)]
             + [(67, 2), (64, 2)] + [(60, 1), (64, 1), (67, 1), (69, 1)]
             + [(72, 2), (69, 1), (65, 1)] + [(67, 1), (71, 1), (74, 2)]
             + [(68, 2), (71, 2)] + [(64, 1), (68, 1), (71, 1), (74, 1)])
# alt only: a tenor line under the piano's melody in the breakdown
C_TENOR = ([(57, 2), (60, 2)] + [(57, 1), (55, 1), (53, 2)]
           + [(52, 2), (55, 2)] + [(55, 2), (50, 2)]
           + [(60, 2), (57, 2)] + [(53, 1), (57, 1), (60, 2)]
           + [(55, 2), (52, 2)] + [(50, 1), (55, 1), (59, 2)])


class Track(Song):
    def write(self, path, loop_start, loop_end):
        meta = [(0, b'\xFF\x51\x03' + struct.pack('>I', TEMPO_US)[1:])]
        for t, name in ((loop_start, b'loopStart'), (loop_end, b'loopEnd')):
            meta.append((ticks(t), b'\xFF\x06' + bytes([len(name)]) + name))
        chunks = [track(meta)] + [track(ev) for _, ev in sorted(self.tracks.items())]
        with open(path, 'wb') as f:
            f.write(b'MThd' + struct.pack('>IHHH', 6, 1, len(chunks), PPQ) + b''.join(chunks))


def build(alt=False, out=OUT, piano=None):
    """alt: gentler drums, fingerpicked guitar, the bass an octave lower, and a
    softer-touched piano an octave lower, with counter lines in B and the breakdown."""
    s = Track(60_000_000 / TEMPO_US, BPB)
    GTR, FLUTE, BASS, PIANO, PAD, DR = 0, 1, 2, 4, 5, 9
    s.part(GTR, 24, 96, 50)    # nylon guitar
    s.part(FLUTE, 73, 104, 64)  # flute
    s.part(BASS, 33, 92, 50)   # fingered bass
    s.part(PIANO, 0, 78, 60)   # piano
    s.part(PAD, 89, 74, 80)    # warm pad
    s.part(DR, 0, 80, 50)      # drums
    if alt:
        s.tracks[DR].append((0, bytes([0xC9, 8])))  # the room kit: softer than the standard one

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
        if alt:
            guitar_alt(s, GTR, sec, tones, t0)
        else:
            # guitar: the sketch's eighth-note arpeggio throughout (softer in the breakdown)
            pat = [tones[0] - 12, tones[2] - 12, tones[0], tones[1], tones[2], tones[1], tones[0], tones[2] - 12]
            for k in range(8):
                v = 70 if k % 2 else 82
                s.note(GTR, t0 + k * .5, .9, pat[k], v * (.8 if soft else 1))
        if sec == 'intro' and i < 2:
            continue  # the guitar alone
        # bass: the root held, a step to the fifth before the next chord
        # (just the held root in B and the breakdown)
        r = bass_root(root, floor) - (12 if alt else 0)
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
        elif sec == 'B' and not alt:
            for n in voicing:
                s.note(PIANO, t0, BPB - .1, n, 60)
        elif sec == 'C' and i >= 4 and not alt:
            for n in voicing:
                s.note(PIANO, t0, BPB - .1, n, 60)
        drums(s, DR, sec, i, t0, b == len(bars) - 1 or (sec == 'A' and i == 7), gentle=alt)

    pad(s, PAD, bars, total)
    for name, notes in (('A', A_LEAD), ('B', B_LEAD), ('A2', A2_LEAD), ('A3', A3_LEAD)):
        s.lead(FLUTE, start_of[name] * BPB, notes, base=78, final_fade=False)
    if alt:  # the piano's counter lines: under the flute in B, under its own melody in C
        for name, line in (('B', B_COUNTER), ('C', C_TENOR)):
            t = start_of[name] * BPB
            for n, d in line:
                s.note(PIANO, t, d * .95, n, 76)
                t += d
    # the piano's mirrored motif: velocity only (a piano has no swell)
    t = start_of['C'] * BPB
    for n, d in C_PIANO + C_PIANO2:
        s.note(PIANO, t, d * .95, n, 88 if d >= 1.5 else 80)
        t += d
    if alt:
        # a softer touch on the piano: lighter keys (a piano gets brighter and
        # harder the faster it's struck), turned up to make up for it; with
        # the piano at full volume, the rest of the band is turned down instead
        for ch, ev in s.tracks.items():
            for j, (t, e) in enumerate(ev):
                if ch == PIANO and e[0] == 0x90 | PIANO and e[2]:  # and an octave lower
                    ev[j] = (t, bytes([e[0], e[1] - 12, max(1, int(e[2] * .5))]))
                elif ch == PIANO and e[0] in (0x80 | PIANO, 0x90 | PIANO):  # the note-offs to match
                    ev[j] = (t, bytes([e[0], e[1] - 12, e[2]]))
                elif e[0] == 0xB0 | ch and e[1] == 7:
                    ev[j] = (t, bytes([e[0], 7, 127 if ch == PIANO else int(e[2] * .8)]))
        if piano is not None:
            s.tracks[PIANO].append((0, bytes([0xC0 | PIANO, piano])))
    s.write(out, loop_start, total)
    return loop_start, total


def guitar_alt(s, GTR, sec, tones, t0):
    """The alt guitar: fingerpicking (the thumb alternating root and fifth on
    the beats, the fingers answering on three of the offbeats), resting in
    the breakdown."""
    lo_r, lo_5 = tones[0] - 12, tones[2] - 12
    if sec == 'C':
        return  # the breakdown is the piano's
    # thumb on the beats (root, fifth, root, fifth), fingers on the offbeats
    for k, n in enumerate([lo_r, lo_5, lo_r, lo_5]):
        s.note(GTR, t0 + k, .95, n, 78 if k % 2 == 0 else 70)
    for at, n in ((.5, tones[2]), (1.5, tones[1]), (2.5, tones[0] + 12)):
        s.note(GTR, t0 + at, 1.3, n, 64)


def drums(s, DR, sec, i, t0, fill, gentle=False):
    """GM: 36 kick, 38 snare, 42 closed hat, 49 crash, 51 ride. gentle: on
    the room kit, a touch softer, and the offbeat hats softer still once
    the band is in."""
    note = s.note
    if gentle:
        def note(ch, t, d, n, v):
            k = .95
            if n == 42 and sec not in ('intro', 'C') and (t - t0) % 1:
                k = .72  # the offbeat hats
            s.note(ch, t, d, n, v * (.8 if n == 49 else k))
    if sec == 'intro':
        if i in (4, 5):  # hats come in with the piano
            for k in range(8):
                note(DR, t0 + k * .5, .1, 42, 38 if k % 2 else 48)
        if i == 6:  # then a kick under them
            note(DR, t0, .2, 36, 80)
            note(DR, t0 + 1.5, .2, 36, 64)
            for k in range(8):
                note(DR, t0 + k * .5, .1, 42, 42 if k % 2 else 54)
        if i == 7:  # and a snare run into A
            note(DR, t0, .2, 36, 84)
            for k in range(6):
                note(DR, t0 + k * .5, .1, 42, 44 if k % 2 else 56)
            for k in range(4):
                note(DR, t0 + 3 + k * .25, .2, 38, 60 + k * 8)
        return
    if sec == 'C':
        if i == 6:  # the build: hats creeping back in
            for k in range(8):
                note(DR, t0 + k * .5, .1, 42, 36 + k * 4)
        if i == 7:  # a kick, then a snare roll into A3
            note(DR, t0, .2, 36, 84)
            for k in range(12):
                note(DR, t0 + 1 + k * .25, .2, 38, 50 + k * 4)
        return
    if i == 0:
        note(DR, t0, 2, 49, 72)
    if sec == 'B':  # half-time: kick 1 and the "and" of 3, snare on 3, ride
        note(DR, t0, .2, 36, 90)
        note(DR, t0 + 2.5, .2, 36, 70)
        note(DR, t0 + 2, .2, 38, 78)
        for k in range(4):
            note(DR, t0 + k, .1, 51, 64 if k % 2 else 74)
        return
    # the sketch's driving groove
    note(DR, t0, .2, 36, 92)
    note(DR, t0 + 1.5, .2, 36, 74)
    note(DR, t0 + 1, .2, 38, 76)
    hats = 6 if fill else 8
    for k in range(hats):
        note(DR, t0 + k * .5, .1, 42, 46 if k % 2 else 60)
    if fill:  # into B: a snare run on the last beat
        for k in range(4):
            note(DR, t0 + 3 + k * .25, .2, 38, 64 + k * 8)
    else:
        note(DR, t0 + 3, .2, 38, 76)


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
    if len(sys.argv) > 1 and sys.argv[1] == '--alt':  # --alt <out.mid> [piano program]: the alt arrangement, to listen to
        build(alt=True, out=sys.argv[2], piano=int(sys.argv[3]) if len(sys.argv) > 3 else None)
        sys.exit()
    a, b = build()
    sec = TEMPO_US / 1e6
    print(f'wrote {os.path.normpath(OUT)}: intro to {a * sec:.1f}s, then the loop to {b * sec:.1f}s')
