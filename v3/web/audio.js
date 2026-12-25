// The sound of the evening: a piano, a hall that answers it, and the people in it.
// `host.js` calls `sound.*`; the tapes come from the Blood module.
const sound = {
  ac: null, muted: false, loops: [],
  // Called from a key or a finger: browsers allow sound only then.
  wake() {
    if (this.ac) { if (this.ac.state !== "running" && !document.hidden) this.ac.resume().catch(() => {}); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
    this.ac = new C(); this.out = this.ac.createGain(); this.out.connect(this.ac.destination);
  },
  // A tape arrives: samples at 32000 a second.
  tape(id, pcm) {},
  // Strike `key` (0 to 87) as hard as `hard`, at `when` on the audio clock, and let go after `hold` seconds.
  note(key, hard, when, hold) {},
  // Everything the piano still has to play or lets ring.
  stop() {},
  mix(id, gain) {},
  cue(id, gain, rate) {},
  mute(on) { this.muted = on; if (this.out) this.out.gain.value = on ? 0 : 1; },
};
