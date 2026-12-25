// The house and the piano. Strings are struck at exact times; everything ends in one hall and one limiter.
const PIANO = 14, STRUCK = [48, 36, 60, 24, 72, 12, 84, 0, 42, 54, 30, 66, 18, 78, 6, 45, 51, 39, 57, 33, 63, 27, 69, 21, 75, 15, 81, 9, 87, 3];
const HALL = 12, PANS = 7, MOST = matchMedia("(pointer: coarse)").matches ? 40 : 64;

const sound = {
  ac: null, muted: false, pcm: [], tapes: [], loops: [], voices: [], gains: [0, 0, 0], most: 0,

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
    const b = ac.createBuffer(1, x.length, 32000);
    b.copyToChannel(x, 0);
    pcm[id] = null;
    this.tapes[id] = b;
    if (id < 3) this.turn(id);
    if (id >= PIANO) this.near = null;
  },

  // A convolver only takes the rate it runs at.
  build() {
    const { ac, pcm } = this, step = 32000 / ac.sampleRate, n = Math.floor((pcm[HALL].length - 3) / step), b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const x = pcm[HALL + c], y = b.getChannelData(c);
      for (let i = 0; i < n; i++) {
        const p = i * step, j = Math.floor(p), t = p - j, a = x[j - 1] || 0, q = x[j], r = x[j + 1], s = x[j + 2];
        y[i] = step * (q + 0.5 * t * (r - a + t * (2 * a - 5 * q + 4 * r - s + t * (3 * (q - r) + s - a))));
      }
      pcm[HALL + c] = null;
    }
    this.hall.buffer = b;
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

  // Silence, now: the strings, and what the hall still holds of them.
  stop() {
    const { ac } = this;
    if (!ac) return;
    for (const v of this.voices) this.cut(v, ac.currentTime, 0.006);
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
