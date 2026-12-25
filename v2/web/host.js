// The browser's side of the valley: which picture is drawn when, sound, keys, fingers and the page.
// The land, the houses, the people, the skis, the wrestlers and every sound are the Blood module.
// Shapes whose corners are pushed out along their normals: boxes and pills, near and far.
const LAND = 6, WATER = 7, PUFF = 10, ROUND = new Set([0, 5, 11, 13]);
layers.push([], [], []);
let tv = null;
const TV = [640, 360];
function studio() {
  const t = target(...TV), rb = gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, ...TV);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
  tv = t;
}
function solids(prog, which, skip) {
  for (const layer of which) layers[layer].forEach((b, s) => {
    if (!b?.n || s === PUFF || (skip && (s === LAND || s === WATER))) return;
    gl.uniform1f(prog.u("uRound"), ROUND.has(s) ? 1 : 0);
    gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, meshes[s].n, gl.UNSIGNED_INT, 0, b.n);
  });
}
function world(prog, x) {
  gl.uniform3fv(prog.u("uEye"), x.subarray(32, 35)); gl.uniform1f(prog.u("uTime"), x[35]); gl.uniform3fv(prog.u("uSun"), x.subarray(48, 51));
  bind(prog, "uNoise", 0, noise);
}
function axes(prog, x) {
  gl.uniform3fv(prog.u("uRight"), x.subarray(36, 39)); gl.uniform3fv(prog.u("uUp"), x.subarray(40, 43)); gl.uniform3fv(prog.u("uFwd"), x.subarray(44, 47));
}
function draw(x) {
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  pass(P.depth, shadow.f, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
  gl.uniformMatrix4fv(P.depth.u("uVP"), false, x.subarray(16, 32)); solids(P.depth, [1, 2], true);
  gl.disable(gl.POLYGON_OFFSET_FILL);

  const s = P.solid;
  gl.useProgram(s.p); world(s, x);
  gl.uniformMatrix4fv(s.u("uLight"), false, x.subarray(16, 32)); gl.uniform4fv(s.u("uLamps"), x.subarray(52, 116)); gl.uniform4fv(s.u("uRooms"), x.subarray(116, 140));
  bind(s, "uShadow", 1, shadow.t);
  if (x[159] > 0) {
    // What is on television is really happening, somewhere under the valley.
    pass(s, tv.f, ...TV); gl.clearColor(0.010, 0.012, 0.030, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.clearColor(0, 0, 0, 1);
    bind(s, "uTV", 2, noise);
    gl.uniformMatrix4fv(s.u("uVP"), false, x.subarray(140, 156)); gl.uniform3fv(s.u("uEye"), x.subarray(156, 159)); gl.uniform1f(s.u("uStage"), 1);
    solids(s, [5]);
    gl.uniform3fv(s.u("uEye"), x.subarray(32, 35));
  }
  pass(s, T.ms, W, Ht); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.uniform1f(s.u("uStage"), 0); gl.uniformMatrix4fv(s.u("uVP"), false, x.subarray(0, 16));
  bind(s, "uTV", 2, tv.t); solids(s, [2, 0, 3]);

  gl.useProgram(P.sky.p); gl.depthMask(false); world(P.sky, x); axes(P.sky, x);
  gl.uniform2f(P.sky.u("uLens"), x[43] * x[39], x[43]); full();

  const b = layers[4][PUFF];
  if (b?.n) {
    gl.useProgram(P.puff.p); world(P.puff, x); axes(P.puff, x); gl.uniformMatrix4fv(P.puff.u("uVP"), false, x.subarray(0, 16));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, meshes[PUFF].n, gl.UNSIGNED_INT, 0, b.n);
    gl.disable(gl.BLEND);
  }
  gl.depthMask(true);
  finish(x[35]);
}

// ---- sound -----------------------------------------------------------------
const pcm = [], LOOPS = 6, SOUNDS = 22, TUNE = 21, loops = [];
// No music until it is asked for: the river is enough.
let hush = (() => { try { return localStorage.getItem("tune") !== "on"; } catch { return true; } })();
let ac = null, out = null, muted = false;
const buffer = (s) => { const b = ac.createBuffer(1, s.length, 32000); b.copyToChannel(s, 0); return b; };
function wake() {
  if (ac) { if (ac.state !== "running" && !document.hidden) ac.resume().catch(() => {}); return; }
  const C = window.AudioContext || window.webkitAudioContext;
  if (!C) return;
  // An iPhone with its silent switch on mutes a page unless it says it is playing something.
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
  ac = new C(); out = ac.createGain(); out.gain.value = muted ? 0 : 0.9; out.connect(ac.destination);
  for (const id of [...Array(LOOPS).keys(), TUNE]) loop(id);
}
// Phones allow sound when a finger lifts, not when it lands: ask at every chance until it runs.
for (const k of ["touchend", "pointerup", "click", "keydown"]) addEventListener(k, () => { if (ac?.state !== "running") wake(); }, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
function loop(id) {
  if (!ac || loops[id] || !pcm[id]) return;
  const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner?.();
  s.buffer = buffer(pcm[id]); s.loop = true; g.gain.value = id === TUNE && !hush ? 0.4 : 0;
  s.connect(g); if (p) g.connect(p).connect(out); else g.connect(out);
  s.start(0, id === TUNE ? 0 : Math.random() * s.buffer.duration); loops[id] = { g, p };
}
function mix(id, gain, pan) {
  const l = loops[id]; if (!l) return;
  l.g.gain.setTargetAtTime(gain, ac.currentTime, 0.05); l.p?.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ac.currentTime, 0.05);
}
function cue(id, gain, rate) {
  if (!ac || ac.state !== "running" || !pcm[id] || gain < 0.01) return;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = pcm[id].b ??= buffer(pcm[id]); s.playbackRate.value = rate; g.gain.value = gain; s.connect(g).connect(out); s.start();
}

// ---- the page --------------------------------------------------------------
const SKI = 0, FOOT = 1, SIT = 2, LIFT = 3, touch = matchMedia("(pointer: coarse)").matches;
const JOYS = ["Ski the piste to the end", "Go through five gates", "Cross the bridge", "Drink a hot coffee", "Warm up by a fire", "Watch the wrestling on TV", "Jump in the hay at the farm", "Take the chairlift"];
const OFFERS = ["", "Take the chairlift", "Sit down and watch", "Drink the coffee", "Sip your coffee", "Get off at the top"];
let last = [], shown = "", joys = 0, offer = 0, gone = 0, told = 0;
function say(text, small, ms = 3200) { const t = $("toast"); t.textContent = text; t.dataset.small = small; t.classList.add("on"); clearTimeout(gone); gone = setTimeout(() => t.classList.remove("on"), ms); }
const count = (n) => { let k = 0; for (; n; n &= n - 1) k++; return k; };
function hud(x) {
  const [mode, speed, has, can, gates, inside, , , z] = last = [...x];
  if (!playing) return;
  const kmh = Math.round(speed * 3.6), key = [mode, kmh, has, can, gates, inside > 0.5].join();
  if (key === shown) return;
  shown = key;
  $("speed").textContent = kmh; $("gauge").classList.toggle("off", mode !== SKI);
  $("skis").textContent = mode === SKI ? "Skis off" : "Skis on"; $("skis").classList.toggle("off", mode > FOOT || inside > 0.5);
  document.body.classList.toggle("walk", mode === FOOT); $("keys").classList.toggle("off", mode > FOOT);
  if (has !== joys) {
    const now = has & ~joys; joys = has;
    JOYS.forEach((j, i) => { $("list").children[i].classList.toggle("done", !!(has >> i & 1)); if (now >> i & 1) say(j, count(has) === 8 ? "That was all eight. Stay as long as you like." : `${count(has)} of 8`); });
    $("joys").textContent = `${count(has)}/8`;
  }
  offer = can; $("offer").classList.toggle("on", can > 0); $("offer").lastElementChild.textContent = OFFERS[can];
  // Once each: what to do when the piste runs out, and how to leave the sofa.
  if (mode === SKI && z > 440 && !(told & 1)) { told |= 1; say("Welcome to the village", touch ? "Take your skis off to walk about" : "F takes your skis off", 4600); }
  if (mode === SIT && !(told & 2)) { told |= 2; say("Tonight: The Yeti against Captain Comet", touch ? "Push the stick to get up" : "Walk to get up", 4200); }
}
const env = { ...drawing, page_draw: (p, n) => draw(f32(p, n)), page_hud: (p, n) => hud(f32(p, n)), page_cue: cue, page_mix: mix, page_pcm: (id, p, n) => { pcm[id] = f32(p, n).slice(); } };

// ---- hands -----------------------------------------------------------------
let playing = false, early = false, turn = 0, stick = null, drag = null;
const keys = new Set(), any = (...k) => k.some((x) => keys.has(x));
function hands() {
  const to = stick ? stick.x : (any("ArrowLeft", "KeyA") ? 1 : 0) - (any("ArrowRight", "KeyD") ? 1 : 0);
  turn += (to - turn) * (stick ? 0.5 : to ? 0.22 : 0.34);
  const push = stick ? stick.y : (any("ArrowUp", "KeyW") ? 1 : 0) - (any("ArrowDown", "KeyS") ? 1 : 0);
  X.va_hands(H, turn, push, any("Space", "Touch") ? 1 : 0);
}
// Pressed before everything is loaded: it starts as soon as it is.
function begin() {
  if (!H) { early = true; return; }
  wake(); if (playing) return;
  playing = true; document.body.classList.add("play"); X.va_tell(H, 1);
  say("Follow the piste to the village", touch ? "The stick steers and pushes" : "↑ pushes, ← → steer", 4200);
}
const use = () => { $("todo").classList.remove("on"); if (offer) X.va_tell(H, 2); }, skis = () => X.va_tell(H, 3);
function again() { told = 0; X.va_tell(H, 0); X.va_tell(H, 1); say("Back to the top", ""); }
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^(Arrow|Space|Enter|Tab)/.test(e.code) && (playing || e.code !== "Tab")) e.preventDefault();
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === "m") return mute();
  if (k === "n") return quiet();
  if (!playing) { if (/^(Space|Enter|Arrow\w+)$/.test(e.code)) begin(); return; }
  if (k === "e" || e.code === "Enter") return use();
  if (k === "f") return skis();
  if (k === "r") return again();
  if (e.code === "Tab") return list();
  keys.add(e.code);
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => { keys.clear(); drop(); drag = null; });
// Drag anywhere to look around.
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault(); if (!playing) return begin();
  $("todo").classList.remove("on"); if (drag) return;
  canvas.setPointerCapture(e.pointerId); drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
});
canvas.addEventListener("pointermove", (e) => {
  if (drag?.id !== e.pointerId) return;
  const k = 2.6 / Math.min(innerWidth, 900) * (e.pointerType === "mouse" ? 1.1 : 1.5);
  X.va_look(H, (drag.x - e.clientX) * k, (drag.y - e.clientY) * k); drag.x = e.clientX; drag.y = e.clientY;
});
for (const k of ["pointerup", "pointercancel"]) canvas.addEventListener(k, (e) => { if (drag?.id === e.pointerId) drag = null; });
const pad = $("stick"), knob = pad.firstElementChild;
function drop() { stick = null; knob.style.transform = ""; }
function lean(e) {
  let x = (e.clientX - stick.cx) / 46, y = (e.clientY - stick.cy) / 46; const r = Math.max(1, Math.hypot(x, y)); x /= r; y /= r;
  // A little slack in the middle, so steering is not also pushing.
  const slack = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.18) / 0.82;
  stick.x = -slack(x); stick.y = -slack(y); knob.style.transform = `translate(${x * 46}px, ${y * 46}px)`;
}
pad.addEventListener("pointerdown", (e) => { e.preventDefault(); wake(); $("todo").classList.remove("on"); pad.setPointerCapture(e.pointerId); const b = pad.getBoundingClientRect(); stick = { id: e.pointerId, cx: b.left + b.width / 2, cy: b.top + b.height / 2, x: 0, y: 0 }; lean(e); });
pad.addEventListener("pointermove", (e) => { if (stick?.id === e.pointerId) lean(e); });
for (const k of ["pointerup", "pointercancel"]) { pad.addEventListener(k, drop); $("jump").addEventListener(k, () => keys.delete("Touch")); }
$("jump").addEventListener("pointerdown", (e) => { e.preventDefault(); wake(); $("jump").setPointerCapture(e.pointerId); keys.add("Touch"); });
addEventListener("contextmenu", (e) => e.preventDefault());
const list = () => $("todo").classList.toggle("on");
function mute() { muted = !muted; if (out) out.gain.value = muted ? 0 : 0.9; $("sound").textContent = muted ? "sound off" : "sound on"; }
function quiet() { hush = !hush; try { localStorage.setItem("tune", hush ? "off" : "on"); } catch {} if (loops[TUNE]) loops[TUNE].g.gain.value = hush ? 0 : 0.4; label(); }
function label() { $("music").textContent = hush ? "music off" : "music on"; }
label();
for (const [id, f] of Object.entries({ start: begin, music: quiet, sound: mute, offer: use, skis, count: list })) $(id).onclick = () => { f(); $(id).blur(); };
$("list").append(...JOYS.map((j) => Object.assign(document.createElement("li"), { textContent: j })));

let prev = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const ms = now - prev; prev = now;
  if (window.held) return;
  pace(ms); resize(); hands();
  X.va_frame(H, Math.min(ms / 1000, 0.06), innerWidth / innerHeight);
}
(async () => {
  if (!gl) { $("note").textContent = "This needs a browser with WebGL 2."; return; }
  scale = +(ask.get("scale") ?? 0.75);
  prepare(); P.puff = program(GLSL.puff_vs, GLSL.common + "\n" + GLSL.puff_fs); studio(); makeNoise();
  const { instance } = await WebAssembly.instantiate(Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0)), { env });
  X = instance.exports; X.__wasm_call_ctors?.();
  H = X.va_open();
  window.valley = { X, H, last: () => last, begin, draw: (dt) => { resize(); X.va_frame(H, dt, innerWidth / innerHeight); } };
  resize(); X.va_frame(H, 0.016, innerWidth / innerHeight);
  document.body.classList.add("ready");
  if (early) begin();
  requestAnimationFrame((t) => { prev = t; tick(t); });
  // Sounds after the first pictures, one at a time.
  for (let i = 0; i < SOUNDS; i++) { await new Promise((r) => setTimeout(r, 40)); X.va_sound(i); if (i < LOOPS || i === TUNE) loop(i); }
})().catch((e) => { $("note").textContent = "It broke: " + e.message; console.error(e); });
