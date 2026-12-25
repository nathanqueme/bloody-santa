#!/usr/bin/env python3
"""Turns Beethoven's scores for violin and orchestra into performances, and writes them into ../core/concert.blood.

    apt install lilypond && pip install mido && python3 v3/score/violin.py          # about a minute

What goes in is the LilyPond source of every part (README.md says where it comes from). LilyPond reads each one
twice over: as MIDI, for how loud every note is, and as a list of notes, slurs, dots and trills. What comes out
is what the players add to that: tempo and its freedoms, trills and turns written out, bows, and for the soloist
the string, the finger and the place on the neck of every note.
"""
import math, os, random, re, shutil, subprocess, sys, tempfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import mido
from make import digits

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'core', 'concert.blood')
SOLO, V1, V2, VA, VC, CB, FL, OB, CL, FG, CO, TR, TI = range(13)
# file, what it is called in there, whose it is, and how far from written to sounding
STRINGS = [('violinoprincipale', SOLO, 0), ('violinoone', V1, 0), ('violinotwo', V2, 0), ('viola', VA, 0), ('violoncello', VC, 0)]
MOVEMENTS = {
    'concerto_2': dict(bpm=45.0, beat=1 / 4, first=3, bar=4, scale=(7, 9, 11, 0, 2, 4, 6), parts=STRINGS + [('basso', CB, -12), ('clarinetti', CL, 0), ('fagotti', FG, 0), ('cornig', CO, -5)]),
    'concerto_3': dict(bpm=141.0, beat=3 / 8, first=1, bar=2, scale=(2, 4, 6, 7, 9, 11, 1), parts=STRINGS + [('basso', CB, -12), ('flauto', FL, 0), ('oboi', OB, 0), ('clarinetti', CL, -3), ('fagotti', FG, 0), ('cornid', CO, -10), ('trombed', TR, 2), ('timpani', TI, 0)]),
    # Cellos and basses share a staff.
    'romance_2': dict(bpm=50.0, beat=1 / 4, first=0, bar=4, scale=(5, 7, 9, 10, 0, 2, 4), parts=STRINGS + [('violoncello', CB, -12), ('flauto', FL, 0), ('oboi', OB, 0), ('fagotti', FG, 0), ('cornif', CO, -7)]),
}
random.seed(61)


class Note:
    def __init__(n, t, d, key, pos, grace=0.0):
        n.t, n.d, n.key, n.pos, n.grace = t, d, key, pos, grace
        n.marks, n.tied, n.slur, n.first, n.vel, n.pizz, n.small = set(), False, False, False, None, False, False


def engrave(name, file, part):
    """The notes of one part, as LilyPond heard them. Times are in whole notes."""
    home = os.path.join(HERE, name)
    tmp = tempfile.mkdtemp()
    shutil.copy(os.path.join(home, file + '.ly'), tmp)
    subprocess.run(['convert-ly', '-e', file + '.ly'], cwd=tmp, check=True, capture_output=True)
    src = open(os.path.join(tmp, file + '.ly')).read()
    open(os.path.join(tmp, 'one.ly'), 'w').write('\\version "2.24.0"\n\\include "event-listener.ly"\n\\include "%s.ly"\n\\score { \\new Staff { \\%s } \\layout { } \\midi { } }\n' % (file, file))
    subprocess.run(['lilypond', '-dno-print-pages', 'one.ly'], cwd=tmp, check=True, capture_output=True)
    text = src.split('\n')
    notes, slur, live = [], 0, []
    grace_t = None
    rows = [r.rstrip('\n').split('\t') for f in os.listdir(tmp) if f.endswith('.notes') for r in open(os.path.join(tmp, f))]
    for r in rows:
        m = re.match(r'([\d.]+)(-[\d.]+)?$', r[0])
        t, g = float(m[1]), float(m[2] or 0)
        if r[1] == 'note':
            col, line = map(int, r[5].split()[1:3])
            if live and (live[0].t, live[0].grace) != (t, g): live = []
            n = Note(t, float(r[4]), int(r[2]), (line, col), g)
            n.slur = slur > 0
            notes.append(n); live.append(n)
        elif r[1] == 'slur':
            slur += 1 if r[2] == '-1' else -1
            if r[2] == '-1' and slur == 1:
                for n in live: n.first = True
            slur = max(slur, 0)
        elif r[1] == 'tie':
            for n in live: n.tied = True
        elif r[1] == 'script':
            for n in live: n.marks.add(r[2])
    for n in notes:
        n.slur = n.slur and not n.first
    # ---- what only the source says: plucked or bowed, small notes, and turns drawn as pictures
    at = [0]
    for l in text: at.append(at[-1] + len(l) + 1)
    where = lambda p: at[p[0] - 1] + p[1]
    order = sorted({where(n.pos) for n in notes}) + [len(src)]
    after = dict(zip(order, order[1:]))
    pizz = [(m.start(), m[1] == 'pizz') for m in re.finditer(r'"\s*(pizz|arco)', src)]
    small = [(m.start(), m[1] == '-2') for m in re.finditer(r"NoteHead\.font-size = #(-?\d)", src)]
    for n in notes:
        p = where(n.pos); q = after[p]
        n.pizz = next((v for a, v in reversed(pizz) if a < q), False)
        n.small = next((v for a, v in reversed(small) if a < p), False)
        if 'scripts.turn' in src[p:q]: n.marks.add('turn')
    # ---- how loud: the MIDI's own velocities
    midi = mido.MidiFile(os.path.join(tmp, next(f for f in os.listdir(tmp) if f.endswith('.midi'))))
    vel = defaultdict(list)
    for tr in midi.tracks:
        now = 0
        for e in tr:
            now += e.time
            if e.type == 'note_on' and e.velocity: vel[now].append((e.note, e.velocity))
    ticks = sorted(vel)
    import bisect
    for n in notes:
        k = round(n.t * 4 * midi.ticks_per_beat)
        i = min(bisect.bisect_left(ticks, k - 2), len(ticks) - 1)
        c = vel[ticks[i]]
        n.vel = next((v for key, v in c if key % 12 == n.key % 12), c[0][1])
    # Tied notes are one.
    out, open_ = [], {}
    for n in sorted(notes, key=lambda n: (n.t + n.grace, n.key)):
        o = open_.pop(n.key, None)
        if o and o.tied and abs(o.t + o.d - n.t) < 0.002 and not n.grace:
            o.d += n.d; o.tied = n.tied; o.marks |= n.marks - {'turn'}
            open_[n.key] = o
            continue
        out.append(n); open_[n.key] = n
    shutil.rmtree(tmp)
    return out


def tempo(parts, bpm, last):
    """From whole notes to seconds."""
    step = 1 / 64
    n = int(last / step) + 2
    pace = [1.0] * n
    solo = parts[0][1]
    # Small notes are a flight of the soloist's: it hesitates, runs, and lands.
    runs = []
    for x in solo:
        if x.small and not x.grace:
            if runs and x.t - runs[-1][1] < 0.02: runs[-1][1] = x.t + x.d
            else: runs.append([x.t, x.t + x.d])
    for a, b in runs:
        for i in range(int(a / step), min(n, math.ceil(b / step))):
            u = (i * step - a) / max(b - a, 0.001)
            pace[i] = 1.5 + 2.0 * math.sin(math.pi * min(1, max(0, u)) ** 0.8)
    for who, notes, _ in parts:
        for x in notes:
            if 'fermata' in x.marks and x.d >= 0.2:
                for i in range(int(x.t / step), min(n, int((x.t + x.d) / step))): pace[i] = min(pace[i], 0.62)
    for i in range(n):
        t = i * step
        pace[i] *= 1 + 0.030 * math.sin(t * 1.55) + 0.018 * math.sin(t * 0.67 + 1)
        left = last - t
        if left < 1.0: pace[i] *= 0.72 + 0.28 * left
    # Nobody changes speed at once.
    pace = [sum(pace[max(0, i - 2):i + 3]) / len(pace[max(0, i - 2):i + 3]) for i in range(n)]
    sec = [0.0]
    for p in pace: sec.append(sec[-1] + step * 240 / bpm / p)

    def clock(t):
        i = min(max(t / step, 0), n - 1); k = int(i)
        return sec[k] + (sec[k + 1] - sec[k]) * (i - k)
    return clock


class Played:
    def __init__(p, at, end, key, hard, part, how=0):
        p.at, p.end, p.key, p.hard, p.part, p.how = at, end, key, hard, part, how
        p.string = p.finger = p.place = 0


SLUR, PIZZ, QUICK, LONG, UP = 1, 2, 4, 8, 16


def perform(name):
    m = MOVEMENTS[name]
    with ThreadPoolExecutor(4) as pool:
        got = list(pool.map(lambda p: engrave(name, p[0], p[1]), m['parts']))
    parts = [(p[1], notes, p[2]) for p, notes in zip(m['parts'], got)]
    last = max(n.t + n.d for _, ns, _ in parts for n in ns)
    clock = tempo(parts, m['bpm'], last)
    # Which notes are about just now, for the neighbours in trills.
    about = defaultdict(lambda: defaultdict(float))
    for _, ns, up in parts:
        for n in ns:
            for w in range(int(n.t) - 1, int(n.t) + 2): about[w][(n.key + up) % 12] += (0.4 if w != int(n.t) else 1) * max(n.d, 0.03)

    def near(key, t, way):
        a = defaultdict(float, about[int(t)])
        for k in m['scale']: a[k] += 0.6
        return key + way * (1 if a[(key + way) % 12] > a[(key + 2 * way) % 12] else 2)
    band, solo = [], []
    for part, ns, up in parts:
        me = part == SOLO
        graces = []
        prev = None
        for n in ns:
            if n.grace: graces.append(n); continue
            a, b = clock(n.t), clock(n.t + n.d)
            key = n.key + up
            for g in graces:
                k = g.t + g.grace
                if abs(g.t - n.t) > 0.001: continue
                each = 0.085 if m['bpm'] < 100 else 0.06
                q = a + g.grace / min(x.d for x in graces) * each
                p = Played(q, q + each * 1.05, g.key + up, 0, part, SLUR | QUICK if g is not graces[0] else QUICK)
                p.hard = n.vel * 0.85
                (solo if me else band).append(p)
            had = bool(graces); graces = []
            v = n.vel
            short = 'staccato' in n.marks
            how = (SLUR if n.slur and not short else 0) | (SLUR if had and me else 0) | (PIZZ if n.pizz else 0)
            hold = (b - a) * (0.55 if short else 0.99 if n.slur or n.first else 0.92)
            if n.pizz: hold = b - a
            out = solo if me else band
            jit = 0 if me else random.gauss(0, 0.006)
            if 'trill' in n.marks and b - a > 0.16:
                hi = near(key, n.t, 1)
                rate = 0.082
                k = max(1, round((b - a) / rate / 2)) * 2 - 1
                w = [1.7] + [1.0 + 0.35 * max(0, 1 - i / 5) for i in range(k - 1)]
                s = (b - a) / sum(w); q = a
                for i in range(k):
                    out.append(Played(q, q + w[i] * s * 1.02, hi if i % 2 else key, v * (1 - 0.1 * (i % 2)), part, (how if i == 0 else SLUR) | QUICK)); q += w[i] * s
            elif 'turn' in n.marks and b - a > 0.3:
                e = min(0.11, (b - a) / 9)
                q = b - 4.6 * e if b - a < 1.4 else a + 0.62 * (b - a)
                out.append(Played(a, q + 0.01, key, v, part, how))
                for k in (near(key, n.t, 1), key, key - 1 if (key - 1) % 12 in (4, 11, 6, 1) else near(key, n.t, -1)):
                    out.append(Played(q, q + e * 1.05, k, v * 0.95, part, SLUR | QUICK)); q += e
                out.append(Played(q, max(q + 0.05, b), key, v, part, SLUR))
            else:
                out.append(Played(a + jit, a + jit + max(0.05, hold), key, v, part, how))
    # ---- loudness, 0 to 1
    def hard(v): return min(1.0, max(0.06, ((v - 28) / 92)))
    for p in band: p.hard = hard(p.hard) * (0.80 if p.part >= FL else 0.9)
    solo.sort(key=lambda p: p.at)
    for i, p in enumerate(solo):
        w = solo[max(0, i - 8):i + 9]
        mid = sum(x.key for x in w) / len(w)
        p.hard = min(1.0, 0.30 + 0.62 * hard(p.hard) + 0.012 * max(-8, min(9, p.key - mid)))
    for l in (band, solo):
        for p in l:
            if p.end - p.at < 0.17: p.how |= QUICK
            if p.end - p.at > 1.2: p.how |= LONG
    # Where the beats fall, and which of the bar each is. The rondo begins with the last sixth of one.
    beats, t, k = [], 0.0, m['first']
    if m['beat'] > 0.3: beats, t, k = [], 1 / 8, 0
    while t < last:
        beats.append((clock(t), k % m['bar'] if m['bar'] == 4 else k % 2 * 2)); t += m['beat']; k += 1
    return band, one_voice(solo), clock(last), beats


def one_voice(solo):
    """No note goes on under the next one, unless both are one chord."""
    for a, b in zip(solo, solo[1:]):
        if b.at - a.at > 0.02: a.end = min(a.end, b.at + (0.03 if b.how & SLUR else -0.004 if b.at - a.at > 0.05 else 0))
        a.end = max(a.end, a.at + 0.035)
    up = True
    for a, b in zip([None] + solo, solo):
        if not b.how & (SLUR | PIZZ) and not (a and b.at - a.at < 0.02): up = not up
        if a and b.at - a.at > 1.5: up = False
        if up: b.how |= UP
    return solo


OPEN = [34, 41, 48, 55]  # G D A E as keys of a piano


def finger(solo):
    """The easiest way to hold the notes: which string, which finger, and how far up the neck the hand is."""
    def ways(n):
        for s in range(4):
            up = n.key - 21 - OPEN[s]
            if up < 0 or up > 34: continue
            if up == 0: yield (s, 0, None, 1.0 + (1.5 if n.end - n.at > 0.7 else 0)); continue
            for f, base in ((1, (0,)), (2, (2, 1)), (3, (4, 3)), (4, (5, 6))):
                # Higher up the steps are smaller: a hand covers more.
                for k in base:
                    h = up - k
                    if h < 1 and not (h == 0 and f > 1): continue
                    if h > 27: continue
                    c = 0.05 * h + (0.25 if k in (1, 3, 6) else 0) + (0.35 if f == 4 else 0) + max(0, h - 12) * 0.05 + (0.1 * up if s < 3 and up > 12 else 0)
                    if n.how & 8 and f == 4: c += 0.5
                    yield (s, f, max(1, h), c)
    best = [{}]
    prev = {None: (0.0, None)}
    table = []
    for i, n in enumerate(solo):
        cur = {}
        gap = n.at - solo[i - 1].at if i else 9
        chord = i and gap < 0.02
        for w in ways(n):
            s, f, h, c = w
            b = None
            for q, (cost, _) in prev.items():
                k = cost + c
                if q:
                    qs, qf, qh = q
                    hh = qh if h is None else h
                    move = abs(hh - qh)
                    k += (0.0 if move == 0 else (0.5 + 0.22 * move) * min(2.5, 0.35 / max(0.08, gap)))
                    k += (0.0 if s == qs else 0.45 * abs(s - qs) * (0.6 if gap > 0.3 else 1.4 if n.how & SLUR else 0.9))
                    if chord and s == qs: k += 50
                    if f and f == qf and s == qs and n.key != solo[i - 1].key: k += 1.2
                    if f and qf and s == qs and (f - qf) * (n.key - solo[i - 1].key) < 0 and move == 0: k += 30
                key = (s, f, (q[2] if q else 1) if h is None else h)
                if b is None or k < b[0]: b = (k, q)
                if key not in cur or k < cur[key][0]: cur[key] = (k, q)
        keep = dict(sorted(cur.items(), key=lambda x: x[1][0])[:40])
        assert keep, n.key
        table.append(keep); prev = keep
    q = min(table[-1], key=lambda k: table[-1][k][0])
    for n, t in zip(reversed(solo), reversed(table)):
        n.string, n.finger, n.place = q
        q = t[q][1]
    shifts = sum(1 for a, b in zip(solo, solo[1:]) if a.place != b.place)
    print('  %d notes, %d moves of the hand, highest %d' % (len(solo), shifts, max(n.place for n in solo)))


def encode(rows):
    return '\n'.join('    ' + ''.join(rows[i:i + 15]) for i in range(0, len(rows), 15))


def pack(notes, solo):
    was, rows = 0, []
    for n in sorted(notes, key=lambda n: (round(n.at * 1000), n.part, n.key)):
        at = max(was, round(n.at * 1000))
        r = digits(at - was, 3) + digits(max(20, round((n.end - n.at) * 500)), 2) + digits(max(0, min(87, n.key - 21)), 1) + digits(round(n.hard * 88), 1)
        r += digits(n.how, 1) + digits(n.string * 5 + n.finger, 1) + digits(n.place, 1) if solo else digits(n.part * 4 + (n.how & 1) + (2 if n.how & 2 else 0), 1)
        rows.append(r); was = at
    return rows


def main():
    songs = []
    second, third, romance = (perform(k) for k in ('concerto_2', 'concerto_3', 'romance_2'))
    # The rondo follows without a stop, as Beethoven wants it.
    go = second[2] + 0.5
    for l in third[:2]:
        for p in l: p.at += go; p.end += go
    beats = second[3] + [(t + go, k) for t, k in third[3]]
    songs.append(('CONCERTO', [a + b for a, b in zip(second[:2], third[:2])], go, beats))
    songs.append(('ROMANCE', romance[:2], 0.0, romance[3]))
    text = open(OUT).read()
    text = text[:text.index('// What v3/score/violin.py wrote')] + '// What v3/score/violin.py wrote. Not by hand.\n'
    for name, (band, solo), at, beats in songs:
        band = [p for p in band if p.at >= 0]
        # The first note is at nought.
        solo.sort(key=lambda p: p.at)
        finger(solo)
        b, s = pack(band, False), pack(solo, True)
        print(name, '%d of the band, %d alone, %.1f s; second part at %.1f' % (len(b), len(s), max(p.end for p in band + solo), at))
        text += '\npriv const %s_LONG: f32 = %.3f\npriv const %s_BAND: u64 = %d\npriv const %s_SOLO: u64 = %d\n' % (name, max(p.end for p in band + solo), name, len(b), name, len(s))
        if at: text += '/// Where its last movement begins.\npub const RONDO: f32 = %.3f\n' % at
        text += 'priv const %s_BAND_NOTES: str = """\n%s\n    """\npriv const %s_SOLO_NOTES: str = """\n%s\n    """\n' % (name, encode(b), name, encode(s))
        was, rows = 0, []
        for t, k in beats: rows.append(digits(round(t * 100) - was, 2) + str(k)); was = round(t * 100)
        text += 'priv const %s_BEATS: u64 = %d\npriv const %s_BEAT_TIMES: str = """\n%s\n    """\n' % (name, len(rows), name, '\n'.join('    ' + ''.join(rows[i:i + 45]) for i in range(0, len(rows), 45)))
    open(OUT, 'w').write(text)
    return songs


if __name__ == '__main__': main()
