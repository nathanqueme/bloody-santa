#!/usr/bin/env python3
"""Turns Beethoven's score into a performance, and writes it into ../core/score.blood.

    pip install mido && python3 v3/score/make.py          # some seconds
    python3 v3/score/make.py --show 20 23                  # prints some bars, writes nothing

What goes in is `appassionata.midi`: every note of the finale, exactly as written, with the repeats played
out (README.md says where it comes from). What comes out is what a pianist adds to that:

  read      the notes, less the long repeat of the middle part; which hand takes which
  clock     beats to seconds: the tempo of every section, the breath before a new phrase
  strength  how hard each key is struck: the score's own p, f, sf and hairpins, the tune over the rest
  fingers   the cheapest way to play it with ten fingers, by dynamic programming, one hand at a time
  lengths   when each key is let go, so that no finger and no key is in two places at once
  pedal     down through a harmony, up when it changes, half way through the scales

Bars are counted from 1 as in the printed score up to bar 307, and on through the coda's two repeats
after that: the Presto is at 308, the end at 379. A moment is a bar plus quarter notes: (12, 1.5).
"""
import math, os, random, sys
from bisect import bisect_right
from collections import defaultdict
from multiprocessing import Pool
import mido

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'core', 'score.blood')
QUARTER = 384
BAR = 2 * QUARTER
L, R = 0, 1


def tick(bar, quarters=0.0):
    return round((bar - 1) * BAR + quarters * QUARTER)


# ---------------------------------------------------------------- read

# The middle part (118 to 307) is marked to be played twice; it is played once. Its last six bars are the same as
# the six before it, so going from bar 117 to the second time round is a join Beethoven wrote.
CUT = (118, 308)

# Where the right hand goes down into the left hand's staff: from, to, and the lowest key that is still its own.
DOWN = [
    ((114, 0), (114, 1.2), 'ges2'), ((166, 0.7), (167, 0), 'c3'), ((167, 0), (168, 0), 'bes2'), ((168, 0), (170, 0), 'c3'),
    ((176, 0.2), (176, 1.2), 'des3'), ((180, 0.2), (180, 1), 'e3'), ((290, 0), (291, 0), 'e3'), ((291, 0), (292, 0.2), 'c3'),
    ((375, 0), (378, 0), 'aes2'), ((379, 0), (380, 0), 'f3'),
]
NAMES = 'c des d ees e f ges g aes a bes b'.split()


def name(key):
    return NAMES[(key + 9) % 12] + str((key + 9) // 12)


def key_of(text):
    return NAMES.index(text[:-1]) + 12 * int(text[-1]) - 9


class Note:
    __slots__ = 'on off key hand hard finger at end'.split()

    def __init__(n, on, off, key, hand):
        n.on, n.off, n.key, n.hand, n.finger = on, off, key, hand, None


def read(path=os.path.join(HERE, 'appassionata.midi')):
    """All the notes, in ticks of the performance, each with its hand."""
    raw = []
    for hand, track in ((R, 1), (L, 2)):
        now, down = 0, defaultdict(list)
        for m in mido.MidiFile(path).tracks[track]:
            now += m.time
            if m.type == 'note_on' and m.velocity:
                down[m.note].append(now)
            elif m.type in ('note_on', 'note_off') and down[m.note]:
                raw.append((down[m.note].pop(0), now, m.note - 21, hand))
    a, b = tick(CUT[0]), tick(CUT[1])
    raw = [n for n in raw if n[0] < a] + [(s - b + a, e - b + a, k, h) for s, e, k, h in raw if s >= b]
    best = {}
    for s, e, k, h in raw:
        for lo, hi, least in DOWN:
            if h == L and tick(*lo) <= s < tick(*hi) and k >= key_of(least):
                h = R
        # The same key twice at once, from two voices: one stroke, held for the longer.
        if (s, k) not in best or best[s, k].off < e:
            best[s, k] = Note(s, e, k, h)
    return sorted(best.values(), key=lambda n: (n.on, n.key))


# ---------------------------------------------------------------- clock

# Quarters to the minute, in straight lines from one to the next. The score gives 134 and, from bar 304, a run up
# to 166 for the Presto; the slow places are where it says dimin. or ritard., or stops altogether.
TEMPO = [
    (1, 0, 130), (4, 1, 126), (5, 0, 118), (5, 1.5, 104), (9, 0, 110), (10, 0, 116), (13, 1, 130), (17, 1, 128), (18, 1, 118), (19, 1.7, 92),
    (20, 0, 112), (21, 0, 124), (35, 0, 128), (49, 0, 129), (64, 0, 129), (76, 0, 131), (95, 0, 129), (96, 0, 133), (112, 0, 131), (116, 0, 126),
    (117, 1.7, 100), (118, 0, 112), (119, 0, 122), (125, 0, 125), (134, 0, 126), (138, 0, 131), (150, 0, 127), (154, 0, 131), (164, 0, 134),
    (174, 0, 133), (175, 1.7, 122), (176, 0, 130), (183, 0, 126), (186, 0, 120), (191, 0, 112), (197, 0, 108), (203, 0, 98), (206, 0, 92),
    (210, 0, 88), (211, 1.7, 80), (212, 0, 108), (213, 1, 123), (221, 0, 125), (226, 0, 116), (227, 0, 92), (227, 1.9, 66), (228, 0, 108),
    (229, 0, 126), (256, 0, 129), (268, 0, 131), (288, 0, 133), (300, 0, 135), (304, 0, 138), (305, 0, 143), (306, 0, 150), (307, 0, 158),
    (307, 1.9, 160), (308, 0, 158), (310, 0, 170), (324, 0, 164), (326, 0, 172), (342, 0, 174), (343, 0, 170), (359, 0, 175), (371, 0, 178),
    (374, 0, 176), (375, 1, 168), (376, 1.7, 140), (377, 0, 128), (380, 0, 104),
]
# New phrases: the bar before each gives a little time away.
PHRASES = [20, 28, 36, 50, 58, 64, 68, 76, 86, 96, 100, 112, 118, 126, 134, 138, 142, 146, 150, 154, 158, 164, 168, 176, 180, 184, 192, 206,
           212, 220, 228, 242, 250, 256, 260, 268, 278, 288, 292, 300, 308, 316, 324, 334, 343, 351, 359]
# Silences and long chords that wait: at this moment the music stops for so many seconds more.
WAITS = [(5, 1.45, 0.30), (13, 0.98, 0.12), (175, 1.98, 0.10), (184, 0, 0.10), (206, 0, 0.20), (211, 1.70, 0.55), (228, 0, 0.12), (308, 0, 0.10),
         (377, 0.9, 0.12), (378, 0.9, 0.22)]


def clock():
    """A function from ticks to seconds."""
    step = 24
    marks = [(tick(b, q), v) for b, q, v in TEMPO]
    waits = sorted((tick(b, q), s) for b, q, s in WAITS)
    phrases = [tick(b) for b in PHRASES]
    times, now = [0.12], 0.12
    for t in range(0, tick(382), step):
        i = min(bisect_right(marks, (t, 1e9)), len(marks) - 1)
        (a, u), (b, v) = marks[i - 1], marks[i]
        pace = u + (v - u) * min(1, max(0, (t - a) / (b - a)))
        for p in phrases:
            if p - BAR * 0.5 <= t < p:  # a breath
                pace *= 1 - 0.09 * ((t - p + BAR * 0.5) / (BAR * 0.5)) ** 1.5
            elif p <= t < p + BAR * 0.25:  # and a lean on the first note
                pace *= 0.96
        pace *= 1 + 0.018 * math.sin(math.pi * 2 * (t / (4 * BAR) - 0.2))  # forward through four bars, and back
        now += step / QUARTER * 60 / pace
        while waits and waits[0][0] < t + step:
            now += waits.pop(0)[1]
        times.append(now)

    def seconds(t):
        i = min(t // step, len(times) - 2)
        return times[int(i)] + (times[int(i) + 1] - times[int(i)]) * (t / step - i)
    return seconds


# ---------------------------------------------------------------- strength

PP, P, MP, MF, F, FF, FFF = 0.20, 0.32, 0.43, 0.54, 0.68, 0.83, 0.95
# The level of the whole, in straight lines: the score's marks, its cresc. and dimin. carried to where they lead.
LEVEL = [
    (1, 0, FF), (5, 0.9, FF), (5, 1.4, P), (10, 0, P), (13, 0.9, 0.62), (13, 1, F), (17, 1.9, 0.66), (18, 0, 0.62), (19, 1.9, PP), (35, 1.9, PP),
    (36, 0, 0.22), (37, 1.7, 0.38), (39, 1.9, 0.28), (41, 1.4, 0.42), (43, 0, 0.42), (43, 1.9, 0.32), (44, 0.2, 0.36), (47, 1.9, 0.72), (48, 0, P),
    (50, 0, 0.36), (57, 1.9, 0.42), (58, 0, F), (61, 0, F), (61, 1.7, 0.54), (62, 0, 0.58), (64, 0, 0.56), (74, 0.5, 0.56), (75, 1.9, F), (76, 0.1, F),
    (76, 0.5, MP), (81, 0, 0.45), (84, 0, 0.72), (85, 1.9, MF), (86, 0.4, MP), (90, 1, 0.46), (94, 0, 0.72), (95, 1.9, 0.50), (96, 0, F),
    (100, 0, 0.72), (111, 1.9, 0.78), (112, 0, FF), (114, 0, FF), (115, 1.9, 0.72), (117, 1.9, 0.24), (118, 0, PP), (122, 0.7, PP), (124, 1, 0.42),
    (125, 0.5, 0.44), (126, 0, P), (130, 0.2, P), (132, 0, 0.46), (133, 1.7, 0.36), (134, 1, 0.36), (137, 1.9, 0.64), (138, 0, F), (142, 0, F),
    (142, 0.4, MP), (145, 1.9, MP), (146, 0, F), (149, 1.9, F), (150, 0, MP), (153, 1.9, MP), (154, 0, F), (158, 0, 0.72), (163, 1.9, 0.78),
    (164, 0, FF), (168, 0, 0.74), (175, 1.9, 0.90), (176, 0, 0.90), (182, 0, 0.84), (184, 0, 0.62), (186, 1, 0.52), (191, 1.9, 0.30), (192, 0, 0.27),
    (204, 0, 0.18), (206, 0, 0.18), (211, 1.9, 0.14), (212, 0, PP), (220, 1.9, PP), (221, 0, 0.24), (225, 1.9, 0.52), (227, 0, 0.48), (227, 1.9, 0.26),
    (228, 0, P), (229, 1.7, 0.43), (231, 1.9, 0.32), (233, 1.7, 0.43), (235, 1.9, 0.34), (236, 0, 0.36), (239, 1.9, 0.72), (240, 0, P), (249, 1.9, 0.42),
    (250, 0, 0.64), (253, 0, F), (253, 1.7, 0.54), (256, 0, 0.56), (266, 0, 0.56), (267, 1.9, 0.72), (268, 0.4, MF), (273, 0, MF), (276, 0, 0.76),
    (277, 1.9, MF), (278, 0.4, MP), (282, 1.2, 0.46), (286, 0, 0.72), (287, 1.9, 0.50), (288, 0, F), (292, 0, 0.72), (299, 1.9, 0.78), (300, 0, 0.72),
    (304, 0, 0.74), (307, 1.9, 0.94), (308, 0, FFF), (309, 1.9, 0.92), (310, 0, P), (315, 1.4, 0.36), (315, 1.9, 0.62), (316, 0, FFF), (317, 1.9, 0.92),
    (318, 0, P), (323, 1.4, 0.36), (323, 1.9, 0.62), (324, 0, FFF), (325, 1.9, 0.92), (326, 0, P), (333, 1.4, 0.40), (333, 1.9, 0.64), (334, 0, FFF),
    (335, 1.9, 0.92), (336, 0, P), (342, 1.9, 0.44), (343, 0, F), (350, 1.9, 0.72), (351, 0, 0.78), (358, 1.9, 0.86), (359, 0, 0.86), (367, 0, 0.82),
    (371, 0, 0.96), (376, 0, 0.90), (376, 1.9, 0.94), (377, 0, 1.0), (381, 0, 1.0),
]
# Hairpins inside a bar or two that swell with the figure: from bar, for so many bars.
SWELLS = [(64, 2), (66, 1), (67, 1), (68, 2), (70, 2), (72, 2), (256, 2), (258, 2), (260, 2), (262, 2)]
# sf and sfp: only the hand it is written for.
SF_RIGHT = [(56, 0), (60, 0), (98, 1.5), (102, 1.5), (104, 1.5), (106, 1.5), (108, 1.5), (110, 1.5), (123, 0), (124, 0), (142, .5), (143, .5), (144, .5),
            (146, .5), (147, .5), (148, .5), (150, .5), (151, .5), (152, .5), (154, .5), (155, .5), (156, .5), (244, 0), (248, 0), (252, 0), (290, 1.5), (294, 1.5),
            (296, 1.5), (298, 1.5), (301, 0), (303, 0), (309, 0), (317, 0), (325, 0), (335, 0), (359, 1), (361, 1), (363, 1), (365, 1), (369, 1), (370, 0), (370, 1), (371, 0)]
SF_LEFT = [(29, 0), (31, 0), (33, 0), (38, 0), (42, 0), (46, 0), (56, 0), (60, 0), (76, 0), (78, 0), (80, 0), (86, 0), (88, 0), (90, 0), (135, 0), (137, 0), (215, 0), (217, 0), (219, 0),
           (230, 0), (234, 0), (238, 0), (244, 0), (248, 0), (252, 0), (268, 0), (270, 0), (272, 0), (278, 0), (280, 0), (282, 0), (309, 0), (317, 0), (325, 0), (335, 0)
           ] + [(b, 1) for b in range(343, 359)]


def strength(notes, dice):
    marks = [(tick(b, q), v) for b, q, v in LEVEL]
    sf = {R: {tick(*m) for m in SF_RIGHT}, L: {tick(*m) for m in SF_LEFT}}

    def level(t):
        i = min(bisect_right(marks, (t, 1e9)), len(marks) - 1)
        (a, u), (b, v) = marks[i - 1], marks[i]
        x = u + (v - u) * min(1, max(0, (t - a) / (b - a)))
        for bar, bars in SWELLS:
            p = (t - tick(bar)) / (bars * BAR)
            if 0 <= p < 1:
                x += 0.12 * math.sin(math.pi * p) - 0.03
        return x
    chords = {h: defaultdict(list) for h in (L, R)}
    for n in notes:
        chords[n.hand][n.on].append(n)
    for hand, slices in chords.items():
        other, times = chords[1 - hand], sorted(slices)
        tops = [max(n.key for n in slices[t]) for t in times]
        for i, t in enumerate(times):
            near = tops[max(0, i - 8):i + 9]
            lift = (tops[i] - sum(near) / len(near)) * 0.006  # a line grows as it climbs
            beat = 0.045 if t % BAR == 0 else 0.022 if t % QUARTER == 0 else 0.0 if t % (QUARTER // 2) == 0 else -0.028
            keys = sorted(n.key for n in slices[t])
            for n in slices[t]:
                x = level(t) + max(-0.05, min(0.05, lift)) + beat
                long = (n.off - n.on) / QUARTER
                if len(keys) > 1:
                    # The tune is on top in the right hand; the left hand's weight is at the bottom.
                    outer = n.key == (keys[-1] if hand == R else keys[0])
                    x += 0.05 if outer else -0.01 if n.key in (keys[0], keys[-1]) else -0.07
                if hand == L:
                    x -= 0.0 if long >= 1 else 0.05 if t in other or i % 2 else 0.03
                elif long >= 0.9:
                    x += 0.06  # it has to last
                if t in sf[hand]:
                    x += 0.17 if x > 0.5 else 0.22
                elif t in sf[1 - hand]:
                    x += 0.03
                n.hard = max(0.10, min(1.0, x + dice.gauss(0, 0.014)))


# ---------------------------------------------------------------- fingers

# How far apart two fingers are, in semitones, up the keyboard for the right hand (after Parncutt and others 1997):
# as far as they can at all, comfortably, at ease; at ease, comfortably, as far as they can.
SPANS = {
    (0, 1): (-5, -3, 1, 5, 9, 11), (0, 2): (-4, -2, 3, 7, 11, 13), (0, 3): (-3, -1, 5, 9, 12, 14), (0, 4): (-1, 1, 7, 12, 14, 16),
    (1, 2): (1, 1, 1, 2, 4, 5), (1, 3): (1, 1, 3, 4, 6, 7), (1, 4): (2, 2, 5, 7, 9, 10),
    (2, 3): (1, 1, 1, 2, 3, 5), (2, 4): (1, 1, 3, 4, 6, 7), (3, 4): (1, 1, 1, 2, 4, 5),
}
# Where each finger lies when the hand is still, in semitones from the middle finger.
REST = (-4.2, -1.8, 0.0, 1.8, 3.8)
WIDTH = 150


def is_black(key):
    return key % 12 in (1, 4, 6, 9, 11)


def stretch(f, g, d):
    """What it costs to have finger g `d` semitones above finger f."""
    if f > g:
        f, g, d = g, f, -d
    least, lo, a, b, hi, most = SPANS[f, g]
    c = 0.0
    if d < a:
        c += (a - d) * (0.7 if f == 0 else 1.0)
    if d > b:
        c += (d - b) * 0.8
    if d < lo:
        c += (lo - d) * 2.0
    if d > hi:
        c += (d - hi) * 2.5
    if d < least:
        c += (least - d) * 8.0 + 6
    if d > most:
        c += (d - most) * 8.0 + 6
    return c


STRETCH = {(f, g, d): stretch(f, g, d) for f in range(5) for g in range(5) if f != g for d in range(-90, 91)}


def choices(keys, held, lefty):
    """Every way to put fingers on `keys` (low to high as the hand lies) in order with the ones that are down."""
    def go(i, least):
        if i == len(keys):
            yield ()
            return
        for f in range(least, 5 - (len(keys) - i - 1)):
            for rest in go(i + 1, f + 1):
                yield (f,) + rest
    for fs in go(0, 0):
        ok = 0.0
        for g, k in held:
            for f, key in zip(fs, keys):
                if f == g:
                    ok = 1e4
                elif (f < g) != (key < k):
                    ok += 60 if min(f, g) == 0 else 400
        yield fs, ok


def finger(job):
    """Fingers for one hand: [(on, off, key)] in ticks and `gap` seconds before each chord, to a finger for each."""
    notes, seconds, hand = job
    lefty = hand == L
    slices = defaultdict(list)
    for i, (on, off, key) in enumerate(notes):
        slices[on].append((-key if lefty else key, off, i))
    times = sorted(slices)
    # A state: total cost, fingers still down ((finger, key, off)…), the last chord, the one before it, where the hand is, and how we came.
    beam = [(0.0, (), (), (), None, None)]
    for n, t in enumerate(times):
        chord = sorted(slices[t])
        keys = [k for k, _, _ in chord]
        black = [is_black(abs(k)) for k in keys]
        gap = seconds[n] - seconds[n - 1] if n else 1.0
        rush = min(1.0, 0.16 / gap) ** 1.2  # with time to spare, nothing is hard
        gap2 = seconds[n] - seconds[n - 2] if n > 1 else 2.0
        rush2 = min(1.0, 0.30 / gap2) ** 1.2
        found = {}
        for state in beam:
            total, down, last, before, where, _ = state
            held = tuple(d for d in down if d[2] > t)
            for fs, cost in choices(keys, [(f, k) for f, k, _ in held], lefty):
                c = total + cost
                now = list(zip(fs, keys))
                every = now + [(f, k) for f, k, _ in held]
                for a in range(len(now)):
                    f, k = now[a]
                    for g, j in every[a + 1:]:
                        if f != g:
                            c += 1.3 * STRETCH[f, g, j - k]
                    if black[a]:
                        c += 1.8 if f == 0 else 0.7 if f == 4 else 0
                    c += (0, 0, 0, 0.45, 0.4)[f]
                    for g, j in last:
                        if g == f:
                            if j != k:
                                c += rush * (9 + 0.4 * min(12, abs(j - k)))
                        elif j == k:
                            c += 1.2 * rush
                        else:
                            c += rush * min(14.0, STRETCH[g, f, k - j]) * (1.0 if len(last) * len(now) == 1 else 0.45)
                            if f == 0 and black[a] and (g < f) != (j < k) and not is_black(abs(j)):
                                c += 3 * rush  # passing the thumb under onto a black key
                    for g, j in before:
                        if g == f and j != k:
                            c += 1.6 * rush2
                        elif g != f and j == k:
                            c += 1.0 * rush2
                        elif g != f:
                            c += 0.25 * rush2 * min(10.0, STRETCH[g, f, k - j])
                here = sum(k - REST[f] for f, k in every) / len(every)
                if where is not None:
                    c += rush * 0.55 * min(16.0, abs(here - where))
                    here = here if len(every) > 2 else 0.35 * where + 0.65 * here if abs(here - where) < 7 else here
                nowt = tuple(now)
                sig = (nowt, last, tuple((f, k) for f, k, _ in held))
                if sig not in found or c < found[sig][0]:
                    found[sig] = (c, held + tuple((f, k, chord[a][1]) for a, (f, k) in enumerate(now)), nowt, last, here, state)
        beam = sorted(found.values(), key=lambda s: s[0])[:WIDTH]
    out = [0] * len(notes)
    state, n = beam[0], len(times) - 1
    while state[5] is not None:
        for (f, _), (_, _, i) in zip(state[2], sorted(slices[times[n]])):
            out[i] = f
        state, n = state[5], n - 1
    return out, beam[0][0]


# ---------------------------------------------------------------- lengths

SAME_KEY = 0.042    # a key is up this long before it is struck again
SAME_FINGER = 0.024  # and a finger this long before it strikes another
SHORT = 0.040


def lengths(notes, seconds, dice):
    """Puts every note at its second, and lets go of it in time."""
    by_hand = {h: sorted({n.on for n in notes if n.hand == h}) for h in (L, R)}
    chords = defaultdict(list)
    for n in notes:
        chords[n.hand, n.on].append(n)
    for (hand, on), chord in chords.items():
        base = seconds(on) + dice.gauss(0, 0.0032)
        loud = max(n.hard for n in chord)
        low = min(n.key for n in chord)
        high = max(n.key for n in chord)
        for n in chord:
            n.at = base
            if len(chord) > 1:
                # The tune comes first by a hair; a big chord in the left hand rolls up from the bass.
                if hand == R:
                    n.at += -0.004 if n.key == high else 0.004 + 0.002 * dice.random()
                else:
                    n.at += -0.006 + 0.016 * (n.key - low) / max(12, high - low)
            if hand == L and on % BAR == 0 and n.key == low:
                n.at -= 0.004
            n.at = round(max(0.0, n.at), 3)
            i = bisect_right(by_hand[hand], on)
            following = by_hand[hand][i] if i < len(by_hand[hand]) else None
            end = seconds(n.off)
            if following is not None and abs(following - n.off) < 2:
                quick = (n.off - n.on) <= QUARTER / 2
                # Legato when it is quiet; at full voice the fast notes come apart.
                end += 0.012 if not quick or loud < 0.6 else -0.10 * (end - base)
            else:
                end = base + (end - base) * 0.96
            n.end = end
    last = max(n.on for n in notes)
    for n in notes:
        if n.on == last:  # the last chord is held until it has gone round the hall
            n.end = n.at + 2.6 + 0.02 * (n.key % 5)
        n.end = max(n.end, n.at + SHORT)
    for thing, rest in ((lambda n: n.key, SAME_KEY), (lambda n: (n.hand, n.finger), SAME_FINGER)):
        row = defaultdict(list)
        for n in sorted(notes, key=lambda n: n.at):
            row[thing(n)].append(n)
        for line in row.values():
            for a, b in zip(line, line[1:]):
                a.end = min(a.end, b.at - rest)
    # A hand cannot hold what its next note takes it away from: out of order, too wide, or far off.
    for hand in (L, R):
        mine = sorted((n for n in notes if n.hand == hand), key=lambda n: n.at)
        for i, a in enumerate(mine):
            for b in mine[i + 1:]:
                if b.on == a.on:
                    continue
                if b.at > a.end + 0.12:
                    break
                if not together(a, b):
                    a.end = min(a.end, b.at - 0.004)
                there = abs(lies(chords[hand, b.on]) - lies(chords[hand, a.on]))
                if there > 0.05 and (a.end < b.at + 0.03 or not together(a, b)):
                    a.end = min(a.end, b.at - min(0.55 * (b.at - a.at), 0.015 + there / 4.0))
            a.end = max(a.end, min(a.at + SHORT, a.end + 1))
    for n in notes:
        n.end = round(n.end, 3)
        assert n.end - n.at >= 0.025, ('too short', where(n.on), name(n.key), n.end - n.at)
    notes.sort(key=lambda n: (n.at, n.key))


def together(a, b):
    """Whether one hand can hold both, each finger where it lies."""
    if a.finger > b.finger:
        a, b = b, a
    if a.finger == b.finger:
        return False
    d = b.key - a.key if a.hand == R else a.key - b.key
    return 0 < d <= SPANS[a.finger, b.finger][5]


def across(key):
    """Metres along the keyboard, near enough."""
    return 0.1645 / 12 * key


def lies(chord):
    """Where the hand is, in metres, when it plays this."""
    side = 1 if chord[0].hand == R else -1
    return sum(across(n.key) - side * across(REST[n.finger]) for n in chord) / len(chord)


def where(t):
    return '%d+%.2f' % (t // BAR + 1, t % BAR / QUARTER)


# ---------------------------------------------------------------- pedal

# Where the score itself writes Ped.: down all through.
WRITTEN = [((1, 0), (5, 1)), ((112, 0), (118, 0)), ((176, 0), (178, 1.5)), ((180, 0), (182, 1.5)), ((184, 0), (185, 1)), ((186, 0), (187, 1)),
           ((188, 0), (189, 1)), ((190, 0), (191, 1)), ((206, 0), (212, 0)), ((371, 0), (379, 1.99))]


def pedal(notes, seconds):
    """[(second, depth)]: at each the pedal is let up, and goes down again to `depth`; 0 leaves it up."""
    out, spans = [], [(tick(*a), tick(*b)) for a, b in WRITTEN]
    end = max(n.off for n in notes)
    # What sounds in each half bar, and whether it runs in steps or stands in chords.
    beats = []
    for t in range(0, end, QUARTER):
        here = [n for n in notes if n.on < t + QUARTER and n.off > t]
        weigh = defaultdict(float)
        for n in here:
            weigh[(n.key + 9) % 12] += min(n.off, t + QUARTER) - max(n.on, t)
        struck = sorted((n for n in here if n.on >= t), key=lambda n: (n.hand, n.on))
        steps = sum(a.hand == b.hand and a.on != b.on and 0 < abs(a.key - b.key) <= 2 and max(a.key, b.key) < 63 for a, b in zip(struck, struck[1:]))
        dry = steps / max(1, len(struck) - 1)
        chord = frozenset(p for p, w in weigh.items() if w >= 0.22 * max(weigh.values()))
        bass = min((n.key for n in here), default=None)
        beats.append((t, chord, bass, dry, bool(here), sum(b.off - b.on for b in here) / max(1, len(here))))
    held, depth, since = None, None, 0
    for t, chord, bass, dry, sound, _ in beats:
        inside = next((s for s in spans if s[0] <= t < s[1]), None)
        if inside:
            if depth != 'written' or t == inside[0]:
                out.append((seconds(t), 1.0))
            held, depth = None, 'written'
            continue
        want = 0.0 if not sound else 0.95 if dry < 0.15 else 0.6 if dry < 0.45 else 0.3
        # Hold on while the harmony is the same, for two bars at most.
        same = held is not None and depth == want and len(chord | held) <= max(4, len(held)) and len(chord - held) <= 1 and t - since < 2 * BAR
        if not same or (want < 0.5 and want > 0):
            if want or depth not in (0.0, None):
                out.append((seconds(t), want))
            since, held = t, chord
        depth = want
    out.append((max(n.end for n in notes) + 0.1, 0.0))
    # Not faster than a foot.
    tidy = []
    for t, d in out:
        if not (tidy and t - tidy[-1][0] < 0.22):
            tidy.append((round(t, 2), d))
    return tidy


# ---------------------------------------------------------------- out

def digits(x, n):
    """`n` characters, base 89, from '%' to '~' less the backslash: nothing a string has to escape."""
    x = int(x)
    assert 0 <= x < 89 ** n, x
    s = ''
    for _ in range(n):
        d = x % 89 + 37
        s = chr(d + (d >= 92)) + s
        x //= 89
    return s


def write(notes, foot):
    was, rows = 0, []
    for n in notes:
        at = round(n.at * 1000)
        rows.append(digits(at - was, 2) + digits(round(n.end * 1000) - at, 2) + digits(n.key, 1) + digits(round(n.hard * 88), 1) + digits(n.hand * 5 + n.finger, 1))
        was = at
    was, foots = 0, []
    for t, d in foot:
        foots.append(digits(round(t * 100) - was, 2) + digits(round(d * 88), 1))
        was = round(t * 100)
    text = open(OUT).read()
    head = text[:text.index('// What v3/score/make.py wrote')]
    length = max(round(n.end * 1000) for n in notes) / 1000
    a, b = head.split('pub const LENGTH: f32 = ')
    head = a + 'pub const LENGTH: f32 = %.3f\n' % length + b.split('\n', 1)[1]

    def block(rows, wide):
        return '\n'.join('    ' + ''.join(rows[i:i + wide]) for i in range(0, len(rows), wide))
    with open(OUT, 'w') as f:
        f.write(head + '// What v3/score/make.py wrote. Not by hand.\n\n'
                'priv const COUNT: u64 = %d\npriv const STEPS: u64 = %d\n'
                '/// Seven characters a note: milliseconds since the one before (2), how long it is held (2), key, strength, hand and finger.\n'
                'priv const NOTES: str = """\n%s\n    """\n'
                '/// Three characters a foot: hundredths of a second since the one before (2), and how far down.\n'
                'priv const FEET: str = """\n%s\n    """\n' % (len(rows), len(foots), block(rows, 20), block(foots, 46)))
    return length


def main():
    dice = random.Random(57)
    notes, seconds = read(), clock()
    strength(notes, dice)
    jobs = []
    for hand in (L, R):
        mine = [n for n in notes if n.hand == hand]
        jobs.append(([(n.on, n.off, n.key) for n in mine], [seconds(t) for t in sorted({n.on for n in mine})], hand))
    with Pool(2) as pool:
        for hand, (fingers, cost) in zip((L, R), pool.map(finger, jobs)):
            mine = [n for n in notes if n.hand == hand]
            print('left ' if hand == L else 'right', len(mine), 'notes, cost a note', round(cost / len(mine), 2))
            for n, f in zip(mine, fingers):
                n.finger = f
    lengths(notes, seconds, dice)
    foot = pedal(notes, seconds)
    if '--show' in sys.argv:
        i = sys.argv.index('--show')
        show(notes, int(sys.argv[i + 1]), int(sys.argv[i + 2]))
    else:
        print('%d notes, %d feet, %.1f seconds' % (len(notes), len(foot), write(notes, foot)))
    return notes, foot, seconds


def show(notes, lo, hi):
    for hand in (R, L):
        rows = defaultdict(list)
        for n in notes:
            if n.hand == hand and tick(lo) <= n.on < tick(hi + 1):
                rows[n.on].append(n)
        print('right' if hand == R else 'left')
        for bar in range(lo, hi + 1):
            print('  %d:' % bar, '  '.join('+'.join('%s/%d' % (name(n.key), n.finger + 1) for n in sorted(ns, key=lambda n: n.key))
                                           for t, ns in sorted(rows.items()) if tick(bar) <= t < tick(bar + 1)))


if __name__ == '__main__':
    main()
