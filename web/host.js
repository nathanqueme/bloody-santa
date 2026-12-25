// What the browser must do itself: WebGL calls, sound playback, keys and touches.
// The game, its course, its models, its physics and its sounds are the Blood module.
function solids(prog, stains) {
  for (const layer of stains ? [0, 1, 2] : [0, 2]) layers[layer].forEach((b, s) => {
    if (!b?.n) return;
    gl.uniform1f(prog.u("uRound"), s === 0 || s === 5 ? 1 : 0);
    gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, meshes[s].n, gl.UNSIGNED_INT, 0, b.n);
  });
}
function world(prog, x) {
  gl.uniform3fv(prog.u("uEye"), x.subarray(32, 35)); gl.uniform1f(prog.u("uTime"), x[35]); gl.uniform1f(prog.u("uMood"), x[51]); gl.uniform3fv(prog.u("uSun"), x.subarray(48, 51));
  bind(prog, "uNoise", 0, noise);
}
function draw(x) {
  gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
  pass(P.depth, shadow.f, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.disable(gl.CULL_FACE); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
  gl.uniformMatrix4fv(P.depth.u("uVP"), false, x.subarray(16, 32)); solids(P.depth, false);
  gl.disable(gl.POLYGON_OFFSET_FILL);

  pass(P.solid, T.ms, W, Ht); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(P.solid.u("uVP"), false, x.subarray(0, 16)); gl.uniformMatrix4fv(P.solid.u("uLight"), false, x.subarray(16, 32));
  world(P.solid, x); bind(P.solid, "uShadow", 1, shadow.t);
  solids(P.solid, true);
  gl.useProgram(P.sky.p); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); world(P.sky, x);
  gl.uniform3fv(P.sky.u("uRight"), x.subarray(36, 39)); gl.uniform3fv(P.sky.u("uUp"), x.subarray(40, 43)); gl.uniform3fv(P.sky.u("uFwd"), x.subarray(44, 47));
  gl.uniform2f(P.sky.u("uLens"), x[43] * x[39], x[43]); full();
  finish(x[35]);
}

// ---- sound -----------------------------------------------------------------
const pcm = [], MUSIC = 8;
// No music until it is asked for.
let hush = (() => { try { return localStorage.getItem("tune") !== "on"; } catch { return true; } })(), tune = null;
let ac = null, out = null, muted = false, track = null;
function wake() {
  if (ac) { if (ac.state !== "running") ac.resume().catch(() => {}); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  // An iPhone with its silent switch on mutes a page unless it says it is playing something.
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
  ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.8; out.connect(ac.destination); decode(); music();
}
// Phones allow sound when a finger lifts, not when it lands: ask at every chance until it runs.
for (const k of ["touchend", "pointerup", "click", "keydown"]) addEventListener(k, () => { if (ac?.state !== "running") wake(); }, { capture: true, passive: true });
const buffer = (s) => { const b = ac.createBuffer(1, s.length, 32000); b.copyToChannel(s, 0); return b; };
function music() {
  if (!ac || track || !pcm[MUSIC]) return;
  track = ac.createBufferSource(); track.buffer = buffer(pcm[MUSIC]); track.loop = true;
  const g = tune = ac.createGain(); g.gain.value = hush ? 0 : 0.5; track.connect(g).connect(out); track.start();
}
// Santa's voice, recorded and dry. He stops speaking before he speaks again.
const clips = {}; let talk = null;
async function decode() {
  for (const [name, b64] of Object.entries(VOICES)) {
    const b = await ac.decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer).catch(() => null);
    if (b) (clips[name.slice(-2, -1)] ??= []).push(b);
  }
}
function speak(what, gain) {
  const set = clips[what]; if (!set) return;
  const now = ac.currentTime;
  if (talk && !talk.over) { talk.g.gain.setTargetAtTime(0, now, 0.012); talk.s.stop(now + 0.06); }
  let k = Math.floor(Math.random() * set.length); if (set.length > 1 && talk?.b === set[k]) k = (k + 1) % set.length;
  const s = ac.createBufferSource(), g = ac.createGain(), t = talk = { s, g, b: set[k], what };
  s.buffer = set[k]; s.playbackRate.value = 0.97 + 0.06 * Math.random(); g.gain.value = gain; s.connect(g).connect(out); s.start(); s.onended = () => { t.over = true; };
}
const OUCH = 6, FALL = 3, WIN = 5;
function cue(id, gain, rate) {
  if (!ac || ac.state !== "running") return;
  if (id === OUCH) { if (talk?.what !== "w" || talk.over) speak("a", 0.9); return; }
  if (id === FALL) return speak("d", 0.9);
  // Jumps are silent, and picking up a present is barely there.
  if (id === 0) return;
  if (id === 4 && gain < 0.4) gain *= 0.3;
  if (id === WIN) speak("w", 1);
  if (!pcm[id]) return;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = pcm[id].b ??= buffer(pcm[id]); s.playbackRate.value = rate; g.gain.value = gain; s.connect(g).connect(out); s.start();
}

// ---- the page --------------------------------------------------------------
const AREAS = ["Maple Street", "Pine Hill", "Toytown", "Midnight"];
let shown = "", ended = false, last = [], area = -1, gone = 0;
const NTH = ["1st", "2nd", "3rd", "4th"];
const time = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
function hud(x) {
  const [mode, given, bag, falls, clock, , stop, , rank, warn] = last = [...x];
  $("left").classList.toggle("on", playing && warn > 0); $("right").classList.toggle("on", playing && warn < 0);
  $("time").textContent = time(clock);
  if (playing && stop >> 1 !== area) { area = stop >> 1; $("area").innerHTML = `<small>Level ${area + 1}</small>${AREAS[area]}`; $("area").classList.add("on"); clearTimeout(gone); gone = setTimeout(() => $("area").classList.remove("on"), 2400); }
  const key = [given, bag, falls, mode, rank].join();
  if (key === shown) return;
  shown = key;
  $("rank").textContent = NTH[rank - 1]; $("given").textContent = `${given}/8`; $("falls").textContent = falls; $("fallen").textContent = falls === 1 ? "death" : "deaths"; $("bag").textContent = bag;
  if (mode === 2 && !ended) { ended = true; $("verdict").textContent = rank === 1 ? "You won!" : `${NTH[rank - 1]} place`; $("told").textContent = rank === 1 ? "The elves never saw you go by." : rank === 4 ? "Every elf got there first." : "The elves will never let you forget it."; $("total").textContent = time(clock); $("got").textContent = bag; $("cost").textContent = falls === 1 ? "1 death" : `${falls} deaths`; setTimeout(() => $("end").classList.add("on"), 1800); }
}
const env = {
  ...drawing,
  page_draw: (p, n) => draw(f32(p, n)),
  page_hud: (p, n) => hud(f32(p, n)),
  page_cue: cue,
  page_pcm: (id, p, n) => { pcm[id] = f32(p, n).slice(); },
};

// Left and right steer, up or space jumps. On a phone: a stick on the left, a button on the right.
let playing = false, aim = 0, stick = null;
const keys = new Set();
const any = (...k) => k.some((x) => keys.has(x));
const JUMP = ["Space", "ArrowUp", "KeyW", "Touch"];
function hands() {
  // Keys are all or nothing, so they ease in and let go faster.
  const to = stick ? stick.v : (any("ArrowLeft", "KeyA") ? 1 : 0) - (any("ArrowRight", "KeyD") ? 1 : 0);
  aim += (to - aim) * (stick ? 0.5 : to ? 0.22 : 0.34);
  X.sr_hands(H, aim, 1, any(...JUMP) ? 1 : 0);
}
// Pressed before everything is loaded: it starts as soon as it is.
let early = 0;
function begin() { if (!H) { early = 1; return; } wake(); if (playing) return; playing = true; document.body.classList.add("play"); area = -1; X.sr_tell(H, 1); }
function again() { ended = false; $("end").classList.remove("on"); X.sr_tell(H, 0); }
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.key === "m" || e.key === "M") return mute();
  if (e.key === "n" || e.key === "N") return quiet();
  if (!playing) { if (/^(Space|Enter|Arrow\w+)$/.test(e.code)) begin(); return; }
  if (e.key === "r" || e.key === "R" || (ended && e.code === "Enter")) return again();
  keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => { keys.clear(); drop(); });
// Anywhere on the title starts it.
canvas.addEventListener("pointerdown", (e) => { if (!playing) { e.preventDefault(); begin(); } });
const pad = $("stick"), knob = pad.firstElementChild;
function drop() { stick = null; knob.style.transform = ""; }
function lean(e) { const d = Math.max(-46, Math.min(46, e.clientX - stick.x)); stick.v = -d / 46; knob.style.transform = `translateX(${d}px)`; }
pad.addEventListener("pointerdown", (e) => { e.preventDefault(); wake(); pad.setPointerCapture(e.pointerId); const b = pad.getBoundingClientRect(); stick = { id: e.pointerId, x: b.left + b.width / 2, v: 0 }; lean(e); });
pad.addEventListener("pointermove", (e) => { if (stick?.id === e.pointerId) lean(e); });
$("jump").addEventListener("pointerdown", (e) => { e.preventDefault(); wake(); $("jump").setPointerCapture(e.pointerId); keys.add("Touch"); });
for (const k of ["pointerup", "pointercancel"]) { pad.addEventListener(k, drop); $("jump").addEventListener(k, () => keys.delete("Touch")); }
addEventListener("contextmenu", (e) => e.preventDefault());
$("start").onclick = begin;
function mute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.8; $("sound").textContent = muted ? "sound off" : "sound on"; }
function quiet() { hush = !hush; try { localStorage.setItem("tune", hush ? "off" : "on"); } catch {} if (tune) tune.gain.value = hush ? 0 : 0.5; label(); }
function label() { $("music").textContent = hush ? "music off" : "music on"; }
label(); $("music").onclick = () => { quiet(); $("music").blur(); };
$("sound").onclick = () => { mute(); $("sound").blur(); };

let prev = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const ms = now - prev; prev = now;
  if (window.held) return;
  pace(ms); resize(); hands();
  X.sr_frame(H, Math.min(ms / 1000, 0.06), innerWidth / innerHeight);
}
(async () => {
  if (!gl) { $("note").textContent = "This needs a browser with WebGL 2."; return; }
  scale = +(ask.get("scale") ?? 0.75);
  prepare(); makeNoise();
  const { instance } = await WebAssembly.instantiate(Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0)), { env });
  X = instance.exports; X.__wasm_call_ctors?.();
  H = X.sr_open(ask.has("still") ? 0 : 1);
  window.santa = { X, H, last: () => last, begin, draw: (dt) => { resize(); X.sr_frame(H, dt, innerWidth / innerHeight); } };
  document.body.classList.add("ready");
  if (early) begin();
  requestAnimationFrame((t) => { prev = t; tick(t); });
  // Sounds after the first pictures, one at a time.
  for (let i = 0; i < 9; i++) { await new Promise((r) => setTimeout(r, 40)); X.sr_sound(i); if (i === MUSIC) music(); }
})().catch((e) => { $("note").textContent = "It broke: " + e.message; console.error(e); });
