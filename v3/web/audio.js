// The house and the piano. Strings are struck at exact times; everything ends in one hall and one limiter.
const PIANO = 14, STRUCK = [48, 36, 60, 24, 72, 12, 84, 0, 42, 54, 30, 66, 18, 78, 6, 45, 51, 39, 57, 33, 63, 27, 69, 21, 75, 15, 81, 9, 87, 3];
// The orchestra, in the order in which strings.blood makes it: first the wood, then what sets it going.
const BODY = 44, BITE = 49, DRUM = 83, BRUSH = 111, LINE = 113, DESK = 24000, LINES = matchMedia("(pointer: coarse)").matches ? 32 : 44;
const FAMILY = {
  solo: [50, [60, 48, 72, 40, 56, 64, 80, 36, 44, 52, 68, 76, 84]],
  desks: [63, [43, 19, 55, 31, 67, 7, 37, 49, 25, 61, 13, 73, 79]],
  pluck: [76, [31, 55, 19, 43, 67, 7, 79]],
  drum: [DRUM, [17]],
};
[[6, 52], [7, 48], [8, 40], [9, 24], [10, 33], [11, 44], [6, 60], [7, 60], [8, 56], [9, 40], [10, 41], [11, 60], [6, 68], [7, 54], [8, 48], [9, 32], [10, 25], [11, 52],
  [6, 44], [7, 66], [8, 32], [9, 16], [10, 49], [11, 36], [7, 42], [8, 64], [10, 17]].forEach(([who, key], i) => { const f = FAMILY[who] ??= [84, [], []]; f[1].push(key); f[2].push(84 + i); });
// Each part: tapes, wood, place, straight to us, by way of the hall; loudness and how much of it `hard` commands; how open the tone is, soft and by how many octaves more when loud;
// seconds to speak and to fall silent; the furthest a tape is stretched; vibrato in cents, and in strength.
const PARTS = [
  ["solo", 0, -0.06, 1.0, 0.34, 2.05, 1.20, 2000, 2.9, 0.024, 0.060, 7, 1, 0.05],
  ["desks", 1, -0.55, 0.7, 0.50, 0.663, 1.12, 1450, 2.5, 0.042, 0.095, 4, 0, 0],
  ["desks", 1, -0.24, 0.6, 0.52, 0.64, 1.12, 1300, 2.4, 0.042, 0.095, 4, 0, 0],
  ["desks", 2, 0.22, 0.6, 0.52, 0.581, 1.12, 1150, 2.4, 0.042, 0.095, 4, 0, 0],
  ["desks", 3, 0.46, 0.7, 0.48, 0.59, 1.12, 900, 2.4, 0.040, 0.100, 4, 0, 0],
  ["desks", 4, 0.62, 0.7, 0.46, 0.858, 1.12, 560, 2.3, 0.045, 0.120, 4, 0, 0],
  [6, -1, -0.12, 0.55, 0.50, 0.349, 1.2, 2200, 1.8, 0.022, 0.040, 5, 0.32, 0.11],
  [7, -1, 0.10, 0.55, 0.50, 0.278, 1.2, 2000, 2.0, 0.016, 0.035, 4, 0.30, 0.05],
  [8, -1, -0.18, 0.55, 0.50, 0.376, 1.3, 1100, 2.4, 0.022, 0.040, 5, 0, 0],
  [9, -1, 0.18, 0.55, 0.50, 0.34, 1.25, 900, 2.2, 0.018, 0.040, 5, 0.12, 0.02],
  [10, -1, -0.38, 0.48, 0.62, 0.396, 1.35, 520, 2.6, 0.030, 0.060, 5, 0, 0],
  [11, -1, 0.34, 0.50, 0.50, 0.363, 1.35, 900, 2.9, 0.014, 0.040, 5, 0, 0],
  ["drum", -1, 0.08, 0.6, 0.55, 1.96, 1.5, 260, 3.2, 0.001, 0.300, 99, 0, 0],
].map(([tapes, wood, place, dry, wet, loud, reach, dark, bright, speak, fall, far, shake, pulse]) => ({ tapes, wood, place, dry, wet, loud, reach, dark, bright, speak, fall, far, shake, pulse }));
const HALL = 12, PANS = 7, MOST = matchMedia("(pointer: coarse)").matches ? 40 : 64;

const sound = {
  ac: null, muted: false, pcm: [], tapes: [], loops: [], voices: [], lines: [], gains: [0, 0, 0], most: 0,

  wake() {
    if (this.ac) { if (this.ac.state !== "running" && !document.hidden) this.ac.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    // Heard with the phone on silent, like any film.
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
    this.open(new C({ latencyHint: "balanced" }));
  },

  // Also given an OfflineAudioContext when the sound is measured.
  open(ac) {
    this.ac = ac;
    const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    this.out = gain(this.muted ? 0 : 1, ac.destination);
    // The limiter leans on a fortissimo, and the curve after it cannot be passed.
    const curve = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 1.6, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); }
    const lid = ac.createWaveShaper(); lid.curve = curve; lid.connect(this.out);
    const trim = gain(1 / 1.6, lid);
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -9; limit.knee.value = 8; limit.ratio.value = 8; limit.attack.value = 0.003; limit.release.value = 0.22;
    limit.connect(trim);
    this.desk = gain(0.8, limit);
    this.wet = gain(1);
    this.hall = ac.createConvolver(); this.hall.normalize = false;
    this.wet.connect(this.hall); this.hall.connect(this.desk);
    // The bass a little to the left, the treble a little to the right, and the lid throws it all into the hall.
    this.keys = gain(1, this.desk); this.keys.connect(gain(0.36, this.wet));
    this.pans = Array.from({ length: PANS }, (_, i) => this.pan((i / (PANS - 1) - 0.5) * 0.9, this.keys));
    this.crowd = gain(1, this.desk); this.crowd.connect(gain(0.35, this.wet));
    // A chair for each part, on wood of its own if it has strings. The band sits further back, and more of it comes by way of the hall.
    this.lines = []; this.nears = {}; this.wrist = this.sway();
    // The hall is warm enough: what the band sends into it has its lows held back.
    const far = ac.createBiquadFilter(); far.type = "lowshelf"; far.frequency.value = 330; far.gain.value = -9; far.connect(this.wet);
    this.chairs = PARTS.map((p) => {
      const to = gain(1), out = this.pan(p.place, gain(p.dry, this.desk)), wood = p.wood < 0 ? null : ac.createConvolver();
      out.connect(gain(p.wet, far));
      if (wood) { wood.normalize = false; to.connect(wood); wood.connect(out); } else to.connect(out);
      return { to, wood };
    });
    for (let id = 0; id < this.pcm.length; id++) if (this.pcm[id]) this.load(id);
  },

  pan(at, to) {
    const { ac } = this;
    if (!ac.createStereoPanner) { const g = ac.createGain(); g.connect(to); return g; }
    const p = ac.createStereoPanner(); p.pan.value = at; p.connect(to); return p;
  },

  // Tapes come one at a time, before or after there is anything to play them on.
  tape(id, pcm) { this.pcm[id] = pcm; if (this.ac) this.load(id); },

  load(id) {
    const { ac, pcm } = this, x = pcm[id];
    if (id === HALL || id === HALL + 1) { if (pcm[HALL] && pcm[HALL + 1]) this.build(); return; }
    if (id >= BODY && id < BITE) {
      const n = x.length / 2, b = this.ears([x.subarray(0, n), x.subarray(n)]);
      PARTS.forEach((p, i) => { if (p.wood === id - BODY) this.chairs[i].wood.buffer = b; });
      pcm[id] = null; return;
    }
    const b = ac.createBuffer(1, x.length, id === BITE || id >= 63 ? DESK : 32000);
    b.copyToChannel(x, 0);
    pcm[id] = null;
    this.tapes[id] = b;
    if (id < 3) this.turn(id);
    if (id >= PIANO) { this.near = null; this.nears = {}; }
  },

  build() {
    const { pcm } = this;
    this.hall.buffer = this.ears([pcm[HALL], pcm[HALL + 1]]);
    pcm[HALL] = pcm[HALL + 1] = null;
  },
  // A convolver only takes the rate it runs at.
  ears(xs) {
    const { ac } = this, step = 32000 / ac.sampleRate, n = Math.floor((xs[0].length - 3) / step), b = ac.createBuffer(2, n, ac.sampleRate);
    xs.forEach((x, c) => {
      const y = b.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const p = i * step, j = Math.floor(p), t = p - j, a = x[j - 1] || 0, q = x[j], r = x[j + 1], s = x[j + 2];
        y[i] = step * (q + 0.5 * t * (r - a + t * (2 * a - 5 * q + 4 * r - s + t * (3 * (q - r) + s - a))));
      }
    });
    return b;
  },

  // A loop goes round twice at once, half a lap apart, one on each side.
  turn(id) {
    const { ac } = this, g = ac.createGain(), b = this.tapes[id];
    g.gain.value = 0; g.connect(this.crowd);
    for (const side of [-1, 1]) {
      const s = ac.createBufferSource();
      s.buffer = b; s.loop = true; s.playbackRate.value = 1 + side * 0.004;
      s.connect(this.pan(side * 0.75, g)); s.start(0, side < 0 ? 0 : b.duration / 2);
    }
    this.loops[id] = g;
    if (this.gains[id]) g.gain.setTargetAtTime(this.gains[id], ac.currentTime, 0.1);
  },

  // The nearest string recorded so far, for each key.
  lookup() {
    const have = STRUCK.map((key, i) => [key, this.tapes[PIANO + i]]).filter((x) => x[1]);
    if (!have.length) return null;
    return Array.from({ length: 88 }, (_, k) => have.reduce((a, b) => (Math.abs(b[0] - k) < Math.abs(a[0] - k) ? b : a)));
  },

  note(key, hard, when, hold) {
    const { ac, voices } = this;
    if (!ac || !(hard > 0) || !(key >= 0 && key < 88)) return;
    this.near ??= this.lookup();
    if (!this.near) return;
    const now = ac.currentTime, at = Math.max(when, now), [from, buffer] = this.near[key];
    hard = Math.min(hard, 1);
    // The same string again: the hammer stops what it was doing.
    for (const v of voices) if (v.key === key && !v.cut && v.ends > at) this.cut(v, at, 0.012);
    let alive = 0, quiet = null, least = Infinity;
    for (const v of voices) if (!v.cut && v.ends > at) {
      alive++;
      const left = v.loud * Math.exp(-(at - v.at) * v.dies) * (at > v.off ? Math.exp((v.off - at) / v.damp) : 1);
      if (left < least) { least = left; quiet = v; }
    }
    this.most = Math.max(this.most, alive);
    if (alive >= MOST) this.cut(quiet, at, 0.015);

    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), hz = 440 * 2 ** ((key - 48) / 12);
    const rate = 2 ** ((key - from) / 12), loud = 0.62 * hard ** 1.7;
    s.buffer = buffer; s.playbackRate.value = rate;
    // A soft hammer leaves the high partials asleep.
    f.type = "lowpass"; f.Q.value = -3; f.frequency.value = Math.min((380 + 1.6 * hz) * 2 ** (4.2 * hard), 15000, ac.sampleRate * 0.45);
    g.gain.value = loud;
    s.connect(f); f.connect(g); g.connect(this.pans[Math.round(key / 87 * (PANS - 1))]);
    s.start(at);
    const v = { s, g, key, at, loud, cut: false, off: Infinity, damp: 0.16 - 0.0014 * key, dies: 0.6 + 0.00055 * hz, ends: at + buffer.duration / rate };
    // Felt comes down on all but the short strings, which have none.
    if (key < 69) { v.off = at + Math.max(hold, 0.04); if (v.off < v.ends) { g.gain.setTargetAtTime(0, v.off, v.damp); s.stop(v.ends = v.off + v.damp * 8); } }
    s.onended = () => { g.disconnect(); f.disconnect(); s.disconnect(); const i = voices.indexOf(v); if (i >= 0) { voices[i] = voices[voices.length - 1]; voices.pop(); } };
    voices.push(v);
  },
  cut(v, at, over) {
    v.cut = true;
    v.g.gain.setTargetAtTime(0, at, over);
    try { v.s.stop(at + over * 8); } catch {}
  },

  // The nearest tape there is so far of a family, for each key.
  tapeFor(family, key) {
    const near = this.nears[family] ??= (() => {
      const [first, keys, ids] = FAMILY[family], have = keys.map((k, i) => [k, this.tapes[ids ? ids[i] : first + i]]).filter((x) => x[1]);
      return have.length ? Array.from({ length: 88 }, (_, k) => have.reduce((a, b) => (Math.abs(b[0] - k) < Math.abs(a[0] - k) ? b : a))) : [];
    })();
    return near[key];
  },
  // Sixteen turns of a wrist, no two alike. Played at the speed of the vibrato, 512 to a turn.
  sway() {
    const n = 8192, b = this.ac.createBuffer(1, n, 8000), y = b.getChannelData(0), w = Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const u = i / n, wide = 1 + 0.13 * Math.sin(w * (3 * u + 0.1)) + 0.10 * Math.sin(w * (7 * u + 0.6)), late = 0.10 * Math.sin(w * (2 * u + 0.3)) + 0.07 * Math.sin(w * (5 * u + 0.8));
      y[i] = wide * Math.sin(w * (16 * u + late)) + 0.10 * Math.sin(w * (3 * u + 0.45)) + 0.07 * Math.sin(w * (5 * u));
    }
    return b;
  },

  // One note of the orchestra. `how`: 1 slurred to the one before, 2 plucked, 4 part of a trill or a run, 8 swells and dies away.
  bow(part, key, hard, when, hold, how) {
    const { ac, lines } = this, p = PARTS[part];
    // Wire brushes on the drum are noise, and that is all.
    if (ac && part === 12 && how & 64) { if (this.tapes[BRUSH + key]) this.once(this.tapes[BRUSH + key], Math.max(when, ac.currentTime + 0.003), hard * 0.45, 0.97 + 0.06 * Math.random(), this.chairs[part].to); return; }
    if (!ac || !p || !(hard > 0) || !(key >= 0 && key < 88) || !(hold > 0)) return;
    key = Math.round(key); hard = Math.min(hard, 1); how |= 0;
    const plucked = (how & 2) > 0 && p.wood >= 0, struck = plucked || p.tapes === "drum", tape = this.tapeFor(plucked ? "pluck" : p.tapes, key);
    if (!tape) return;
    const at = Math.max(when, ac.currentTime + 0.003), off = at + hold, hz = 440 * 2 ** ((key - 48) / 12), loud = p.loud * hard ** p.reach * this.trim(part, key) * (plucked ? 1.5 : 1);
    const open = Math.min((p.dark + (p.wood < 0 ? 1.6 : 1.1) * hz) * 2 ** (p.bright * hard), 14000, ac.sampleRate * 0.45), quick = (how & 4) > 0, swells = (how & 8) > 0 && hold > 0.6;

    // The same bow, or the same breath: find whoever is just finishing, nearest in pitch.
    let v = null;
    if ((how & 1) && !struck) for (const o of lines) if (o.part === part && !o.cut && !o.struck && o.at < at - 0.012 && Math.abs(o.off - at) < 0.14 && (!v || Math.abs(o.key - key) < Math.abs(v.key - key))) v = o;
    const fresh = !v;
    if (fresh) {
      let alive = 0, quiet = null;
      for (const o of lines) if (!o.cut && o.ends > at) { alive++; if (o.part && (!quiet || o.loud * (o.off < at ? 0.2 : 1) < quiet.loud * (quiet.off < at ? 0.2 : 1))) quiet = o; }
      this.crowded = Math.max(this.crowded ?? 0, alive);
      if (alive >= LINES && quiet) this.hush(quiet, at, 0.015);
      const f = ac.createBiquadFilter(), g = ac.createGain(), env = ac.createGain(), out = ac.createGain();
      f.type = "lowpass"; f.Q.value = -3;
      f.connect(g); g.connect(env); env.connect(out); out.connect(this.chairs[part].to);
      v = { part, f, g, env, out, srcs: new Set(), struck, cut: false, off, ends: off };
      lines.push(v);
      // The hair takes hold, and only then does the string sing.
      if (struck) env.gain.value = 1;
      else {
        const speak = p.speak * (1.35 - 0.6 * hard) * (hold < 0.16 ? 0.55 : hold < 0.3 ? 0.75 : 1);
        env.gain.setValueAtTime(0, 0); env.gain.setValueAtTime(0, at); env.gain.setTargetAtTime(1, at, speak);
      }
      f.frequency.setValueAtTime(struck ? open : open * 0.5, at); if (!struck) f.frequency.setTargetAtTime(open, at + 0.01, 0.035);
      g.gain.setValueAtTime(loud * (struck ? 1 : 0.9), at);
      if (part === 0 && !struck && this.tapes[BITE]) this.once(this.tapes[BITE], at, loud * (0.10 + 0.35 * hard * hard), 0.8 + 0.004 * key, f);
    } else {
      // The finger comes down: a breath less sound, and the new note is there.
      v.out.gain.cancelScheduledValues(Math.min(v.off, at) - 0.0005); v.out.gain.setTargetAtTime(1, at - 0.0005, 0.008);
      v.g.gain.cancelScheduledValues(at - 0.03); v.f.frequency.cancelScheduledValues(at - 0.03);
      if (!quick) v.g.gain.setTargetAtTime(loud * 0.72, at - 0.025, 0.012);
      v.f.frequency.setTargetAtTime(open, at, 0.03);
    }

    const { g } = v, rate = (k) => 2 ** ((key - k) / 12), before = v.key, held = at - v.at;
    if (fresh || Math.abs(key - v.from) > p.far) this.string(v, tape, at, rate(tape[0]), fresh ? 0 : p.wood < 0 ? 0.012 : 0.02, !struck, p, hard);
    else {
      // On one string the hand slides, if it has far to go and time to do it.
      const jump = Math.abs(key - before), slide = part === 0 && !quick && jump > 3 && held > 0.3 && hold > 0.45;
      v.src.playbackRate.setTargetAtTime(rate(v.from), slide ? at - 0.040 : at - 0.004, slide ? 0.018 : p.wood < 0 ? 0.005 : 0.007);
      if (v.reach) v.reach.gain.setTargetAtTime(rate(v.from) * 0.00057779, at, 0.02);
    }
    Object.assign(v, { key, at, loud, off });

    // How it lives while it is held.
    if (!struck) {
      if (swells) { g.gain.setTargetAtTime(loud * 0.5, at, 0.03); g.gain.setTargetAtTime(loud * 1.12, at + 0.12, hold * 0.17); g.gain.setTargetAtTime(loud * 0.42, at + hold * 0.55, hold * 0.2); v.f.frequency.setTargetAtTime(open * 1.25, at + 0.12, hold * 0.17); v.f.frequency.setTargetAtTime(open * 0.7, at + hold * 0.55, hold * 0.2); }
      else {
        g.gain.setTargetAtTime(loud, at, 0.03);
        if (hold > 0.7) { g.gain.setTargetAtTime(loud * 1.10, at + 0.15, hold * 0.2); g.gain.setTargetAtTime(loud * 0.86, at + hold * 0.62, hold * 0.22); }
      }
    }
    if (v.wide) {
      const cents = quick || hold < 0.15 ? 0 : p.shake * (11 + 13 * hard) * (hold < 0.32 ? 0.55 : 1), a = v.wide.gain;
      a.cancelScheduledValues(at - 0.02);
      if (fresh) a.setValueAtTime(0, at); else a.setTargetAtTime(cents * 0.45, at - 0.01, 0.03);
      a.setTargetAtTime(cents, at + Math.min(0.16, hold * 0.25) * (fresh ? 1 : 0.6), 0.11);
    }
    // And lets go.
    const fall = plucked ? 0.12 : p.tapes === "drum" ? Math.max(p.fall, 0.3) : hold < 0.2 ? p.fall * 0.75 : p.fall, till = plucked ? Math.max(off, at + 0.55) : off;
    v.off = off; v.fall = fall; v.ends = till + fall * 8;
    v.out.gain.setTargetAtTime(0, till, fall);
    v.src.stop(v.ends); v.shaker?.stop(v.ends);
  },

  // A line of the song, through an old microphone: no depth, a little edge, and the hall behind it.
  sing(line, hard, when) {
    const { ac } = this, b = this.tapes[LINE + line], cues = this.cues ??= new Set();
    if (!ac || !b) return;
    if (!this.mike) {
      const low = ac.createBiquadFilter(), edge = ac.createBiquadFilter(), top = ac.createBiquadFilter(), wet = ac.createGain();
      low.type = "highpass"; low.frequency.value = 170; low.Q.value = 0.6;
      edge.type = "peaking"; edge.frequency.value = 2900; edge.gain.value = 4; edge.Q.value = 0.8;
      top.type = "lowpass"; top.frequency.value = 9500;
      wet.gain.value = 0.16;
      low.connect(edge); edge.connect(top); top.connect(this.desk); top.connect(wet); wet.connect(this.wet);
      this.mike = low;
    }
    const s = ac.createBufferSource(), g = ac.createGain(), v = { s, g };
    s.buffer = b; g.gain.value = hard * 0.62; s.connect(g); g.connect(this.mike); s.start(Math.max(when, ac.currentTime));
    cues.add(v);
    s.onended = () => { cues.delete(v); g.disconnect(); s.disconnect(); };
  },

  // A string, or a column of air, set going in line `v`; whatever sounded there gives way over `over` seconds.
  string(v, [from, buffer], at, rate, over, round, p, hard) {
    const { ac } = this, s = ac.createBufferSource(), x = ac.createGain();
    s.buffer = buffer; s.loop = round;
    s.playbackRate.setValueAtTime(round && !over ? rate * 0.9955 : rate, at);
    if (round && !over) s.playbackRate.setTargetAtTime(rate, at, 0.022);
    x.gain.value = 1;
    if (over) { x.gain.setValueAtTime(0, 0); x.gain.setValueAtTime(0, at - 0.01); x.gain.setTargetAtTime(1, at - 0.01, over * 0.7); v.fade.gain.setTargetAtTime(0, at - 0.01, over); v.src.stop(at + over * 8); }
    s.connect(x); x.connect(v.f);
    if (p.shake && round) {
      if (!v.shaker) {
        const w = v.shaker = ac.createBufferSource(), wide = v.wide = ac.createGain();
        w.buffer = this.wrist; w.loop = true; w.playbackRate.value = (5.25 + 0.7 * hard + 0.4 * Math.random()) * 512 / 8000;
        wide.gain.value = 0; w.connect(wide); w.start(at, Math.random());
        // Strength goes with it, for `wide` is in cents and the full swing about 20.
        if (p.pulse) { const beat = ac.createGain(); beat.gain.value = p.pulse / 20 / Math.max(p.shake, 0.1); wide.connect(beat); const by = ac.createGain(); by.gain.value = 1; beat.connect(by.gain); v.g.disconnect(); v.g.connect(by); by.connect(v.env); v.by = by; }
      }
      const reach = v.reach = ac.createGain(); reach.gain.setValueAtTime(rate * 0.00057779, 0); v.wide.connect(reach); reach.connect(s.playbackRate);
    }
    const { reach } = v;
    s.start(at - (over ? 0.012 : 0), round ? Math.random() * buffer.duration : 0);
    v.src = s; v.fade = x; v.from = from; v.srcs.add(s);
    s.onended = () => {
      s.disconnect(); x.disconnect(); reach?.disconnect(); v.srcs.delete(s);
      if (v.src !== s) return;
      for (const n of [v.shaker, v.wide, v.by, v.f, v.g, v.env, v.out]) n?.disconnect();
      const i = this.lines.indexOf(v); if (i >= 0) this.lines.splice(i, 1);
    };
  },
  once(buffer, at, loud, rate, to) {
    const s = this.ac.createBufferSource(), g = this.ac.createGain();
    s.buffer = buffer; s.playbackRate.value = rate; g.gain.value = loud; s.connect(g); g.connect(to); s.start(at);
    s.onended = () => { s.disconnect(); g.disconnect(); };
  },
  // The wood favours some notes, as wood does, but not as much as all that.
  trim(part, key) {
    const wood = this.chairs[part].wood?.buffer;
    if (!wood) return 1;
    const kept = wood.kept ??= [];
    if (kept[key]) return kept[key];
    const x = wood.getChannelData(0), f1 = 440 * 2 ** ((key - 48) / 12), dark = PARTS[part].dark * 3;
    let sum = 0;
    for (let n = 1; n < 25 && n * f1 < 6000; n++) {
      const w = Math.PI * 2 * n * f1 / wood.sampleRate, c = 2 * Math.cos(w);
      let a = 0, b = 0;
      for (let i = 0; i < x.length; i++) { const q = x[i] + c * a - b; b = a; a = q; }
      sum += (a * a + b * b - c * a * b) / (n * (1 + (n * f1 / dark) ** 2)) ** 2;
    }
    return kept[key] = (0.35 / Math.sqrt(sum)) ** 0.7;
  },
  hush(v, at, over) {
    v.cut = true; v.ends = at;
    v.out.gain.cancelScheduledValues(at); v.out.gain.setTargetAtTime(0, at, over);
    for (const s of [...v.srcs, v.shaker]) try { s?.stop(at + over * 8); } catch {}
  },

  // Silence, now: the strings, and what the hall still holds of them.
  stop() {
    const { ac } = this;
    if (!ac) return;
    for (const v of this.voices) this.cut(v, ac.currentTime, 0.006);
    for (const v of this.lines) this.hush(v, ac.currentTime, 0.006);
    for (const v of this.cues ?? []) this.cut(v, ac.currentTime, 0.006);
    const old = this.hall, tail = ac.createGain();
    if (!old.buffer) return;
    old.disconnect(); this.wet.disconnect();
    old.connect(tail); tail.connect(this.desk); tail.gain.value = 1; tail.gain.setTargetAtTime(0, ac.currentTime, 0.01);
    setTimeout(() => { old.disconnect(); tail.disconnect(); }, 200);
    this.hall = ac.createConvolver(); this.hall.normalize = false; this.hall.buffer = old.buffer;
    this.wet.connect(this.hall); this.hall.connect(this.desk);
  },

  mix(id, gain) {
    if (Math.abs(gain - this.gains[id]) < 0.002 && (gain > 0 || !this.gains[id])) return;
    this.gains[id] = gain;
    if (this.loops[id]) this.loops[id].gain.setTargetAtTime(gain, this.ac.currentTime, 0.08);
  },

  cue(id, gain, rate) {
    const { ac } = this, b = this.tapes[id];
    if (!ac || !b || !(gain > 0)) return;
    const s = ac.createBufferSource(), g = ac.createGain(), cues = this.cues ??= new Set(), v = { s, g };
    const p = this.pan(id === 6 ? 0 : (Math.random() - 0.5) * 0.9, this.crowd);
    s.buffer = b; s.playbackRate.value = rate || 1; g.gain.value = gain;
    s.connect(g); g.connect(p); s.start();
    cues.add(v);
    s.onended = () => { cues.delete(v); p.disconnect(); g.disconnect(); s.disconnect(); };
  },

  mute(on) { this.muted = on; if (this.out) this.out.gain.setTargetAtTime(on ? 0 : 1, this.ac.currentTime, 0.02); },
};
