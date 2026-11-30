"""Three pieces in other styles that reuse Skyward's leitmotif.

The motif: Skyward's opening, A C D E(held) A. In scale steps that is
0 2 3 4 7 (up the scale, a hold on the 5th, a leap to the octave) with the
rhythm 8th 8th 8th, dotted quarter, quarter. Each piece below restates it
in its own key, tempo and instruments.

Run: python3 variants.py <outdir>  (writes d-*.mid, e-*.mid, f-*.mid)
"""
import math
import struct
import sys

from compose import PPQ, ticks, track, triad

MOTIF_STEPS = [0, 2, 3, 4, 7]
MOTIF_BEATS = [.5, .5, .5, 1.5, 1]

MAJOR = [0, 2, 4, 5, 7, 9, 11]
MINOR = [0, 2, 3, 5, 7, 8, 10]


def motif(tonic, scale, start_step=0, stretch=1.0, invert=False):
    """The leitmotif as (midi, beats) starting on scale step start_step."""
    out = []
    for s, d in zip(MOTIF_STEPS, MOTIF_BEATS):
        k = start_step + (-s if invert else s)
        out.append((tonic + 12 * (k // 7) + scale[k % 7], d * stretch))
    return out


class Song:
    def __init__(self, bpm, bpb):
        self.bpm, self.bpb = bpm, bpb
        self.tracks = {}  # ch -> event list

    def part(self, ch, program, vol, reverb, bank=None):
        ev = self.tracks.setdefault(ch, [])
        if ch != 9:
            ev.append((0, bytes([0xC0 | ch, program])))
        ev.append((0, bytes([0xB0 | ch, 7, vol])))
        ev.append((0, bytes([0xB0 | ch, 91, reverb])))

    def note(self, ch, t, dur, n, v):
        ev = self.tracks[ch]
        ev.append((ticks(t), bytes([0x90 | ch, n, max(1, min(127, int(v)))])))
        ev.append((ticks(t + dur), bytes([0x80 | ch, n, 0])))

    def cc(self, ch, t, num, val):
        self.tracks[ch].append((ticks(t), bytes([0xB0 | ch, num, max(0, min(127, int(val)))])))

    def lead(self, ch, t, notes, base=80, final_fade=True):
        """A melody with breath gaps and an expression arc over each phrase
        (rests split phrases), louder on higher notes, swells on held notes."""
        starts, tt = [], t
        for _, d in notes:
            starts.append(tt)
            tt += d
        phrases, cur = [], []
        for i, (n, _) in enumerate(notes):
            if n is None:
                if cur:
                    phrases.append(cur)
                cur = []
            else:
                cur.append(i)
        if cur:
            phrases.append(cur)
        for ph in phrases:
            p0, p1 = starts[ph[0]], starts[ph[-1]] + notes[ph[-1]][1]
            lo, hi = min(notes[i][0] for i in ph), max(notes[i][0] for i in ph)
            for i in ph:
                n, d = notes[i]
                t0 = starts[i]
                final = final_fade and i == len(notes) - 1
                height = (n - lo) / max(1, hi - lo)
                gap = 0.0 if final else (0.2 if i == ph[-1] else min(0.06, d * 0.15))
                self.note(ch, t0, d - gap, n, 66 + 24 * height)
                k = 0.0
                while k < d - gap + 1e-9:
                    pos = (t0 + k - p0) / max(1e-6, p1 - p0)
                    lvl = base + 20 * math.sin(math.pi * (pos * 0.9 + 0.05)) + 8 * height
                    if d >= 1.5:
                        u = k / d
                        lvl += 10 * math.sin(math.pi * u / 1.2) if u < 0.6 else 10 - 22 * (u - 0.6) / 0.4
                    if final:
                        lvl *= max(0.25, 1 - 0.75 * k / d)
                    self.cc(ch, t0 + k, 11, max(30, min(127, lvl)))
                    k += 1 / 16

    def swell(self, ch, start, end, phrase, lo, hi, fade_from=None):
        """Expression rising and falling over each `phrase` beats."""
        k = start
        while k < end:
            u = ((k - start) % phrase) / phrase
            lvl = lo + (hi - lo) * math.sin(math.pi * u)
            if fade_from is not None and k > fade_from:
                lvl *= max(0.2, 1 - (k - fade_from) / (end - fade_from))
            self.cc(ch, k, 11, lvl)
            k += 0.25

    def write(self, path):
        tempo = int(60_000_000 / self.bpm)
        meta = [(0, b'\xFF\x51\x03' + struct.pack('>I', tempo)[1:])]
        chunks = [track(meta)] + [track(ev) for _, ev in sorted(self.tracks.items())]
        with open(path, 'wb') as f:
            f.write(b'MThd' + struct.pack('>IHHH', 6, 1, len(chunks), PPQ) + b''.join(chunks))


def bass_root(root, floor):
    r = root - 12
    while r < floor:
        r += 12
    return r


# ------------------------------------------------- d: Hearthside (town waltz)
def hearthside(path):
    """Town: a waltz in F major, 3/4 at 96. Clarinet sings the motif over harp
    and pizzicato strings; an accordion answers it in the middle."""
    s = Song(96, 3)
    LEAD, HARP, PIZZ, ACC, BASS = 0, 1, 2, 3, 4
    s.part(LEAD, 71, 100, 60)   # clarinet
    s.part(HARP, 46, 92, 70)    # orchestral harp
    s.part(PIZZ, 45, 70, 60)    # pizzicato strings
    s.part(ACC, 21, 64, 60)     # accordion
    s.part(BASS, 32, 96, 40)    # acoustic bass
    F = 65
    chords = [(53, 'maj'),  # intro bar
              (53, 'maj'), (48, 'maj'), (50, 'min'), (58 - 12, 'maj'),
              (53, 'maj'), (48, 'maj'), (58 - 12, 'maj'), (48, 'maj'),
              (53, 'maj'), (57 - 12, 'min'), (58 - 12, 'maj'), (53, 'maj'),
              (55 - 12, 'min'), (48, 'maj'), (48, 'maj'), (53, 'maj')]
    lead = (motif(F, MAJOR)[:4] + [(77, 2), (76, .5), (74, .5)]
            + [(72, 1), (74, 1), (69, 1)] + [(70, 1.5), (69, .5), (67, 1)]
            + motif(F, MAJOR)[:4] + [(79, 2), (77, .5), (76, .5)]
            + [(74, 1), (77, 1), (74, 1)] + [(72, 2.5), (None, .5)]
            + [(81, 1.5), (79, .5), (77, 1)] + [(76, 1.5), (72, 1.5)]
            + [(74, 1), (72, 1), (70, 1)] + [(69, 2.5), (None, .5)]
            + motif(F, MAJOR, start_step=1)[:4] + [(79, 1.5), (77, .5), (76, 1)]
            + [(74, 1), (76, 1), (79, 1)] + [(77, 3)])
    bpb = s.bpb
    s.lead(LEAD, bpb, lead, base=76)
    # accordion: the motif an octave down as a reply, bars 9-12 (under the lead's high line)
    s.lead(ACC, 9 * bpb + 1.5, motif(F - 12, MAJOR)[:4] + [(64, 1.5), (65, 4.5)], base=70)
    floor = bass_root(chords[0][0], 0)
    for b, (root, q) in enumerate(chords):
        t0 = b * bpb
        tones = triad(root, q)
        last = b == len(chords) - 1
        r = bass_root(root, floor)
        if last:
            s.note(BASS, t0, bpb * 2, r, 90)
            for i, n in enumerate([tones[0], tones[2], tones[0] + 12, tones[1] + 12, tones[2] + 12]):
                s.note(HARP, t0 + i * 0.08, bpb * 2, n, 80)
            continue
        # oom-pah-pah: bass on 1, harp and pizz chords on 2 and 3
        s.note(BASS, t0, 0.9, r, 92)
        for beat in (1, 2):
            for n in tones:
                s.note(HARP, t0 + beat, 0.9, n + 12, 64 if beat == 1 else 56)
                if b > 0:
                    s.note(PIZZ, t0 + beat, 0.3, n + 12, 60)
        # harp roll on the downbeat
        s.note(HARP, t0, 1, tones[0], 76)
    s.write(path)


# ----------------------------------------------- e: Storm Talon (boss battle)
def storm_talon(path):
    """Boss: A minor at 152, driving. Brass states the motif over chugging
    overdriven guitar, strings, timpani and rock drums; the motif climbs
    through Dm and F before the last E major turns it back home."""
    s = Song(152, 4)
    BRASS, GTR, STR, TIMP, BASS, DR = 0, 1, 2, 3, 4, 9
    s.part(BRASS, 61, 104, 50)  # brass section
    s.part(GTR, 29, 74, 30)     # overdriven guitar
    s.part(STR, 48, 82, 70)     # string ensemble
    s.part(TIMP, 47, 100, 60)   # timpani
    s.part(BASS, 33, 100, 30)   # fingered bass
    s.part(DR, 0, 96, 30)
    A = 69
    chords = [(57, 'min'),  # intro bar: drums and guitar
              (57, 'min'), (53, 'maj'), (55, 'maj'), (52, 'min'),
              (57, 'min'), (53, 'maj'), (55, 'maj'), (52, 'maj'),
              (50, 'min'), (57, 'min'), (53, 'maj'), (52, 'maj'),
              (57, 'min')]
    lead = (motif(A, MINOR) + [(77, 1.5), (76, .5), (72, 1), (74, 1)]
            + [(79, 2), (77, 1), (74, 1)] + [(76, 3.5), (None, .5)]
            + motif(A, MINOR) + [(84, 1.5), (83, .5), (81, 1), (77, 1)]
            + [(79, 1), (83, 1), (86, 1), (83, 1)] + [(80, 3.5), (None, .5)]
            + motif(A - 12, MINOR, start_step=3) + [(72, 1.5), (71, .5), (69, 2)]
            + motif(A - 12, MINOR, start_step=5) + [(83, 2), (80, 2)]
            + [(81, 4)])
    bpb = s.bpb
    s.lead(BRASS, bpb, lead, base=86)
    floor = bass_root(chords[0][0], 0)
    n_bars = len(chords)
    s.swell(STR, 0, (n_bars + 1) * bpb, 4 * bpb, 80, 112, fade_from=n_bars * bpb - bpb)
    for b, (root, q) in enumerate(chords):
        t0 = b * bpb
        tones = triad(root, q)
        last = b == n_bars - 1
        r = bass_root(root, floor)
        power = [r + 12, r + 19, r + 24]
        if last:
            for n in power:
                s.note(GTR, t0, bpb * 1.5, n, 100)
            s.note(BASS, t0, bpb * 1.5, r, 100)
            for n in tones:
                s.note(STR, t0, bpb * 1.5, n + 12, 90)
            s.note(TIMP, t0, 2, r + 12, 110)
            s.note(DR, t0, 1, 36, 110)
            s.note(DR, t0, 3, 49, 100)
            s.note(DR, t0, 3, 57, 90)
            continue
        # guitar: palm-muted 8ths, an accent on 1 and the "and" of 2
        for i in range(8):
            acc = i in (0, 3, 6)
            for n in (power if acc else power[:2]):
                s.note(GTR, t0 + i * .5, .45 if acc else .25, n, 96 if acc else 70)
            s.note(BASS, t0 + i * .5, .4, r, 98 if acc else 80)
        if b > 0:
            for n in tones:
                s.note(STR, t0, bpb, n + 12, 80)
            s.note(STR, t0, bpb, tones[0] + 24, 70)
        # timpani: on each downbeat, a roll into each 4-bar phrase
        s.note(TIMP, t0, 1, r + 12, 96)
        if b % 4 == 3:
            for i in range(8):
                s.note(TIMP, t0 + 2 + i * .25, .25, r + 12, 60 + i * 6)
        # drums: kick on 1, 2.5, 3, 3.5; snare 2 and 4; ride 8ths; crash per phrase
        for k in (0, 1.5, 2, 2.5):
            s.note(DR, t0 + k, .2, 36, 100)
        if b > 0:
            s.note(DR, t0 + 1, .2, 38, 96)
            s.note(DR, t0 + 3, .2, 38, 100)
        for i in range(8):
            s.note(DR, t0 + i * .5, .1, 51 if b > 0 else 42, 70 if i % 2 else 84)
        if b % 4 == 1:
            s.note(DR, t0, 2, 49, 96)
        if b % 4 == 0 and b > 0:
            for i in range(4):
                s.note(DR, t0 + 3 + i * .25, .2, 38, 70 + i * 8)
    s.write(path)


# ---------------------------------------------- f: Hollow Roost (night/cave)
def hollow_roost(path):
    """Night or a cave: A minor at 66, no drums. A celesta plays the motif
    slowly, then its mirror image (falling instead of rising); cello holds
    the roots, a choir breathes the chords and a harp ripples underneath."""
    s = Song(66, 4)
    CEL, CELLO, CHOIR, HARP = 0, 1, 2, 3
    s.part(CEL, 8, 100, 96)     # celesta
    s.part(CELLO, 42, 88, 80)   # cello
    s.part(CHOIR, 52, 72, 100)  # choir aahs
    s.part(HARP, 46, 70, 90)    # harp
    A = 69
    chords = [(57, 'min'), (53, 'maj'), (48, 'maj'), (55, 'maj'),
              (57, 'min'), (53, 'maj'), (50, 'min'), (52, 'maj'), (57, 'min')]
    lead = (motif(A, MINOR) + [(77, 3), (None, 1)]
            + motif(A, MINOR, start_step=4, invert=True) + [(67, 3), (None, 1)]
            + motif(A, MINOR) + [(79, 1.5), (77, .5), (76, 2)]
            + [(74, 1), (72, 1), (69, 1), (65, 1)] + [(68, 4)]
            + [(69, 4)])
    bpb = s.bpb
    s.lead(CEL, 0, lead, base=84)
    n_bars = len(chords)
    end = (n_bars + 1) * bpb
    s.swell(CHOIR, 0, end, 2 * bpb, 70, 110, fade_from=n_bars * bpb - bpb)
    s.swell(CELLO, 0, end, 4 * bpb, 84, 112, fade_from=n_bars * bpb - bpb)
    floor = bass_root(chords[0][0], 0)
    for b, (root, q) in enumerate(chords):
        t0 = b * bpb
        tones = triad(root, q)
        last = b == n_bars - 1
        hold = bpb * 2 if last else bpb + 0.3
        s.note(CELLO, t0, hold, bass_root(root, floor), 84)
        for n in tones:
            s.note(CHOIR, t0, hold, n + (12 if n < 55 else 0), 70)
        if last:
            for i, n in enumerate([tones[0], tones[2], tones[0] + 12, tones[1] + 12]):
                s.note(HARP, t0 + i * 0.25, bpb * 2, n, 60)
            continue
        # harp: a slow rising-then-falling ripple of 8ths
        rip = [tones[0], tones[2], tones[0] + 12, tones[1] + 12, tones[2] + 12, tones[1] + 12, tones[0] + 12, tones[2]]
        for i, n in enumerate(rip):
            s.note(HARP, t0 + i * .5, 1.2, n, 56 if i % 2 else 64)
    s.write(path)


if __name__ == '__main__':
    out = sys.argv[1]
    hearthside(f'{out}/d-hearthside.mid')
    storm_talon(f'{out}/e-storm-talon.mid')
    hollow_roost(f'{out}/f-hollow-roost.mid')
    print('wrote d-hearthside, e-storm-talon, f-hollow-roost')
