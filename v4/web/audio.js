// The ride's ears: loops that follow the train, things that happen once, and a small band that plays from paper.
// `sound.blood` makes every tape and says how loud each loop is; the numbers here are its numbers.
const LOOPS = 13, WHISTLE = 13, CLACK = 16, TAM = 17, SIP = 19, CHUFF = 20, GULL = 22, BIRD = 23, OWL = 26, COW = 27, ECHO = 28, BAND = 30, PAPER = 56, HZ = 32000;
// Out of doors, and so behind the glass when we sit inside: the boiler, water, tunnels, bridges, crickets, the whistle.
const OPEN_AIR = new Set([2, 7, 8, 9, 10, 11, 12]);
// Each instrument: which tape for which key, loudness, place, whether it is held like a bow, seconds to speak and to let go, how much hall.
const PLAYERS = [
  [[[30, 39], [31, 45], [32, 51], [33, 57], [34, 63], [35, 69], [36, 75], [37, 81], [38, 87]], 0.62, -0.10, 0, 0.002, 0.16, 0.30],
  [[[39, 72], [40, 84]], 0.50, 0.28, 0, 0.002, 0.50, 0.45],
  [[[41, 43], [42, 55], [43, 67], [44, 79]], 0.42, 0.10, 1, 0.16, 0.22, 0.50],
  [[[45, 60], [46, 72]], 0.60, -0.25, 1, 0.045, 0.07, 0.30],
  [[[47, 62], [48, 74]], 0.85, 0.22, 1, 0.035, 0.06, 0.35],
  [[[49, 50], [50, 58], [51, 66]], 0.42, 0.18, 0, 0.003, 0.14, 0.25],
  [[[52, 35], [53, 45]], 0.95, 0, 0, 0.002, 0.07, 0.10],
  [[[54, 0]], 0.36, 0.30, 0, 0.002, 0.10, 0.15],
  [[[55, 0]], 0.42, 0.30, 0, 0.002, 0.05, 0.15],
].map(([tapes, loud, place, held, speak, fall, hall]) => ({ tapes, loud, place, held, speak, fall, hall }));

const sound = {
  ac: null, muted: false, pcm: [], tapes: [], loops: [], songs: 1, piece: 0, playing: null, next: 0, xs: null, steps: 0, wild: [0, 0, 0, 0], ears: null,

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
    const curve = new Float32Array(2049);
    for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 1.6, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); }
    const lid = ac.createWaveShaper(); lid.curve = curve; lid.connect(this.out);
    const limit = ac.createDynamicsCompressor();
    limit.threshold.value = -10; limit.knee.value = 8; limit.ratio.value = 6; limit.attack.value = 0.004; limit.release.value = 0.25;
    limit.connect(gain(1 / 1.6, lid));
    this.desk = gain(1, limit);
    this.hall = ac.createConvolver(); this.hall.normalize = false; this.hall.connect(this.desk);
    // The country comes through the window; in a tunnel it all comes back.
    this.glass = ac.createBiquadFilter(); this.glass.type = "lowpass"; this.glass.frequency.value = 1200; this.glass.Q.value = -3; this.glass.connect(this.desk);
    this.back = gain(0, this.hall); this.glass.connect(this.back);
    this.floor = gain(0.8, this.desk); this.floor.connect(this.back);
    this.ring = gain(0.5, this.hall);
    this.radio = gain(this.songs ? 0.9 : 0, this.desk); this.radioHall = gain(this.songs ? 0.9 : 0, this.hall);
    this.seats = PLAYERS.map((p) => { const s = this.pan(p.place, this.radio); s.connect(gain(p.hall, this.radioHall)); return s; });
    this.next = ac.currentTime + 3.5;
    for (let id = 0; id < this.pcm.length; id++) if (this.pcm[id]) this.load(id);
  },
  pan(at, to) {
    if (!this.ac.createStereoPanner) { const g = this.ac.createGain(); g.connect(to); return g; }
    const p = this.ac.createStereoPanner(); p.pan.value = at; p.connect(to); return p;
  },

  // Tapes come one at a time, before or after there is anything to play them on.
  tape(id, pcm) { this.pcm[id] = pcm; if (this.ac) this.load(id); },
  load(id) {
    const { ac, pcm } = this, x = pcm[id];
    if (id >= PAPER) { this.tapes[id] = x; pcm[id] = null; return; }
    if (id === ECHO || id === ECHO + 1) { if (pcm[ECHO] && pcm[ECHO + 1]) { this.hall.buffer = this.room([pcm[ECHO], pcm[ECHO + 1]]); pcm[ECHO] = pcm[ECHO + 1] = null; } return; }
    const b = ac.createBuffer(1, x.length, HZ); b.copyToChannel(x, 0); pcm[id] = null; this.tapes[id] = b;
    if (id >= LOOPS) return;
    // The wheels are all round us: twice at once, half a lap apart, one on each side.
    const g = ac.createGain(), rates = []; g.gain.value = 0; g.connect(OPEN_AIR.has(id) ? this.glass : this.floor);
    for (const side of id < 2 || id === 3 || id > 6 && id < 12 ? [-1, 1] : [0]) {
      const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(side ? this.pan(side * 0.7, g) : g); s.start(0, side < 0 ? 0 : b.duration / 2); rates.push(s.playbackRate);
    }
    if (id === 12) g.connect(this.ring);
    this.loops[id] = { g: g.gain, rates, gain: -1, rate: -1, by: rates.length > 1 ? 0.7 : 1 };
  },
  // A convolver only takes the rate it runs at.
  room(xs) {
    const { ac } = this, step = HZ / ac.sampleRate, n = Math.floor((xs[0].length - 2) / step), b = ac.createBuffer(2, n, ac.sampleRate);
    xs.forEach((x, c) => { const y = b.getChannelData(c); for (let i = 0; i < n; i++) { const p = i * step, j = Math.floor(p); y[i] = step * (x[j] + (x[j + 1] - x[j]) * (p - j)); } });
    return b;
  },

  // What `hear` in sound.blood says, sixty times a second.
  hear(xs) {
    const { ac } = this; this.xs = xs = Float32Array.from(xs);
    if (!ac) return;
    const now = ac.currentTime, to = (p, v, soft) => p.setTargetAtTime(v, now, soft);
    for (let i = 0; i < LOOPS; i++) {
      const l = this.loops[i]; if (!l) continue;
      const gain = xs[i * 2] * l.by, rate = xs[i * 2 + 1];
      if (Math.abs(gain - l.gain) > 0.004 || gain === 0 && l.gain > 0) { l.gain = gain; to(l.g, gain, i === 12 ? 0.04 : 0.12); }
      if (Math.abs(rate - l.rate) > 0.003) { l.rate = rate; l.rates.forEach((r, k) => to(r, rate * (1 + k * 0.006), 0.1)); }
    }
    const [v, gone, pull, open, , puffs, echo, birds, owls, gulls, bells] = xs.subarray(LOOPS * 2);
    if (this.ears === null || Math.abs(open - this.ears) > 0.01) { this.ears = open; to(this.glass.frequency, 1300 * 12 ** open, 0.15); }
    if (Math.abs(echo - (this.echo ?? -1)) > 0.01) { this.echo = echo; to(this.back.gain, echo * 0.3, 0.2); }
    // Four strokes to a turn of the wheels; faster they run together, softer.
    const step = Math.floor(gone / 2.6);
    if (step !== this.steps && v > 0.3) {
      const work = Math.max(0, Math.min(1, 0.35 + pull * 0.9)), loud = puffs * (0.10 + 0.55 * work) / (1 + v * 0.05);
      if (Math.abs(step - this.steps) < 3 && loud > 0.01) this.once(CHUFF + (step & 1), loud * (step % 4 ? 0.8 : 1), 0.92 + 0.12 * Math.min(1, v / 20) + 0.04 * Math.random(), now + 0.02 + Math.max(0, 0.03 - (gone / 2.6 - step) * 2.6 / v), this.glass);
      this.steps = step;
    }
    // Whoever lives here speaks when he likes.
    const near = [[birds, 2.6, () => BIRD + Math.floor(Math.random() * 3), 0.16], [owls, 15, () => OWL, 0.30], [gulls, 4.5, () => GULL, 0.22], [bells, 3.2, () => COW, 0.24]];
    near.forEach(([much, every, who, loud], i) => {
      if (now < this.wild[i]) return;
      this.wild[i] = now + every * (0.4 + 1.3 * Math.random());
      if (much > 0.04) this.once(who(), loud * much * (0.4 + 0.6 * Math.random()), 0.9 + 0.2 * Math.random(), now + 0.02, this.glass, Math.random() * 1.6 - 0.8);
    });
    this.band(now);
  },

  once(id, loud, rate, at, to, place = 0) {
    const { ac } = this, b = this.tapes[id]; if (!b) return;
    const s = ac.createBufferSource(), g = ac.createGain(), p = place ? this.pan(place, to) : null;
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = loud; s.connect(g); g.connect(p ?? to); s.start(at);
    if (id === WHISTLE) g.connect(this.ring);
    s.onended = () => { s.disconnect(); g.disconnect(); p?.disconnect(); };
  },
  cue(id, gain, rate) {
    const { ac, xs } = this; if (!ac) return;
    const now = ac.currentTime + 0.01;
    if (id !== CLACK) return this.once(id, gain, rate, now, id === WHISTLE || id === 14 ? this.glass : this.floor);
    // Ta-tam under one bogie, and softly ta-tam under the next.
    const joints = xs ? xs[LOOPS * 2 + 4] : 1, v = Math.max(2, xs?.[LOOPS * 2] ?? 18);
    for (const [far, soft] of [[0, 1], [5.2, 0.45]]) {
      this.once(CLACK, gain * joints * soft, rate, now + far / v, this.floor, -0.15); this.once(TAM, gain * joints * soft * 0.85, rate, now + (far + 1.9) / v, this.floor, 0.15);
    }
  },

  // ---- the band ------------------------------------------------------------
  // Paper first (how long, then five numbers a note), played a third of a second ahead; and a rest between pieces.
  band(now) {
    if (!this.songs) return;
    if (!this.playing) {
      if (now < this.next) return;
      const paper = this.tapes[PAPER + this.piece % 3]; if (!paper || !this.tapes[PAPER - 1]) return;
      const notes = []; for (let i = 2; i + 4 < paper.length; i += 5) notes.push(paper.subarray(i, i + 5));
      notes.sort((a, b) => a[0] - b[0]); this.playing = { notes, at: now + 0.15, i: 0, long: paper[0], loud: [1.5, 0.75, 1.7][this.piece % 3] }; this.piece++;
    }
    const p = this.playing;
    // After a long sleep nobody wants all the notes at once.
    if (p.i < p.notes.length && p.at + p.notes[p.i][0] < now - 1) p.at = now - p.notes[p.i][0];
    while (p.i < p.notes.length && p.at + p.notes[p.i][0] < now + 0.35) { const [t, who, key, hard, hold] = p.notes[p.i++]; this.play(who, key, hard, Math.max(now, p.at + t), hold, p.loud); }
    if (p.i >= p.notes.length && now > p.at + p.long) { this.playing = null; this.next = now + 16 + 14 * Math.random(); }
  },
  play(who, key, hard, at, hold, much = 1) {
    const { ac } = this, p = PLAYERS[who]; if (!p) return;
    const [id, from] = p.tapes.reduce((a, b) => (Math.abs(b[1] - key) < Math.abs(a[1] - key) ? b : a)), b = this.tapes[id]; if (!b) return;
    const s = ac.createBufferSource(), g = ac.createGain(), f = ac.createBiquadFilter(), loud = p.loud * much * hard ** 1.2;
    s.buffer = b; s.loop = !!p.held; s.playbackRate.value = key ? 2 ** ((key - from) / 12) : 1;
    f.type = "lowpass"; f.Q.value = -3; f.frequency.value = Math.min(14000, 1600 + 11000 * hard);
    g.gain.setValueAtTime(0, 0); g.gain.setValueAtTime(p.held ? 0 : loud, at); if (p.held) g.gain.setTargetAtTime(loud, at, p.speak * 0.6);
    g.gain.setTargetAtTime(0, at + Math.max(hold, key ? 0.05 : 0.5), p.fall);
    s.connect(f); f.connect(g); g.connect(this.seats[who]); s.start(at, p.held ? Math.random() * b.duration : 0); s.stop(at + Math.max(hold, 0.5) + p.fall * 8);
    s.onended = () => { s.disconnect(); f.disconnect(); g.disconnect(); };
  },
  tune(on) {
    this.songs = on; if (!this.ac) return;
    const now = this.ac.currentTime; for (const r of [this.radio, this.radioHall]) { r.gain.cancelScheduledValues(now); r.gain.setTargetAtTime(on ? 0.9 : 0, now, 0.15); }
    if (!on) { this.playing = null; this.next = now; } else this.next = now + 0.4;
  },
  mute(on) { this.muted = on; if (this.ac) this.out.gain.setTargetAtTime(on ? 0 : 1, this.ac.currentTime, 0.02); },
};
