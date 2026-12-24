// What the browser must do itself: WebGL calls, sound playback, keys and touches.
// The game, its course, its models, its physics and its sounds are the Blood module.
const $ = (id) => document.getElementById(id);
const canvas = $("view"), ask = new URLSearchParams(location.search);
const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, powerPreference: "high-performance", preserveDrawingBuffer: ask.has("grab") });
let X, H = 0n;
const f32 = (p, n) => new Float32Array(X.memory.buffer, p >>> 0, Number(n));
const u32 = (p, n) => new Uint32Array(X.memory.buffer, p >>> 0, Number(n));

// ---- drawing ---------------------------------------------------------------
const SH = 2048, ROW = 20;
const P = {}, meshes = [], layers = [[], [], []];
let T = null, shadow = null, noise = null, scale = 1, W = 0, Ht = 0;
function program(vs, fs) {
  const p = gl.createProgram();
  for (const [k, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(k); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const at = {}; return { p, u: (n) => (at[n] ??= gl.getUniformLocation(p, n)) };
}
function texture(int, w, h, fmt, ty, data, filter, wrap) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, int, w, h, 0, fmt, ty, data);
  for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, filter);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, wrap);
  return t;
}
function target(w, h) {
  const t = texture(gl.RGBA16F, w, h, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR, gl.CLAMP_TO_EDGE), f = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
  return { t, f, w, h };
}
function prepare() {
  gl.getExtension("EXT_color_buffer_float"); gl.getExtension("EXT_color_buffer_half_float");
  const G = GLSL, c = G.common + "\n";
  P.solid = program(G.solid_vs, c + G.solid_fs); P.depth = program(G.solid_vs, G.depth_fs);
  P.sky = program(G.full_vs, c + G.sky_fs);
  P.down = program(G.full_vs, G.down_fs); P.up = program(G.full_vs, G.up_fs); P.last = program(G.full_vs, G.last_fs);
  const t = texture(gl.DEPTH_COMPONENT24, SH, SH, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
  shadow = { t, f };
}
function resize() {
  const r = Math.min(devicePixelRatio || 1, 2), sw = Math.round(innerWidth * r), sh = Math.round(innerHeight * r);
  const w = Math.max(2, Math.round(sw * scale)), h = Math.max(2, Math.round(sh * scale));
  if (canvas.width !== sw || canvas.height !== sh) { canvas.width = sw; canvas.height = sh; }
  if (w === W && h === Ht) return;
  W = w; Ht = h;
  if (T) { gl.deleteFramebuffer(T.ms); T.rb.forEach((x) => gl.deleteRenderbuffer(x)); for (const x of [T.hdr, ...T.d, ...T.u]) { gl.deleteFramebuffer(x.f); gl.deleteTexture(x.t); } }
  const n = Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)[0] ?? 0), ms = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, ms);
  const rb = [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].map(([fmt, at]) => {
    const b = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, b);
    return b;
  });
  const d = [], u = [];
  for (let k = 1; k <= 5; k++) { const a = Math.max(1, w >> k), b = Math.max(1, h >> k); d.push(target(a, b)); if (k < 5) u.push(target(a, b)); }
  T = { ms, rb, hdr: target(w, h), d, u };
}
function solids(prog, stains) {
  for (const layer of stains ? [0, 1, 2] : [0, 2]) layers[layer].forEach((b, s) => {
    if (!b?.n) return;
    gl.uniform1f(prog.u("uRound"), s === 0 || s === 5 ? 1 : 0);
    gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, meshes[s].n, gl.UNSIGNED_INT, 0, b.n);
  });
}
const bind = (prog, name, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.u(name), unit); };
function pass(prog, to, w, h) { gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); }
const full = () => { gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); };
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
  gl.disable(gl.DEPTH_TEST);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER, T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, T.hdr.f);
  gl.blitFramebuffer(0, 0, W, Ht, 0, 0, W, Ht, gl.COLOR_BUFFER_BIT, gl.NEAREST);

  let from = T.hdr;
  T.d.forEach((t, i) => { pass(P.down, t.f, t.w, t.h); bind(P.down, "uTex", 0, from.t); gl.uniform2f(P.down.u("uPx"), 1 / from.w, 1 / from.h); gl.uniform1f(P.down.u("uFirst"), i ? 0 : 1); full(); from = t; });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = 3; i >= 0; i--) { const t = T.d[i]; pass(P.up, t.f, t.w, t.h); bind(P.up, "uTex", 0, from.t); gl.uniform2f(P.up.u("uPx"), 1 / from.w, 1 / from.h); full(); from = t; }
  gl.disable(gl.BLEND);
  pass(P.last, null, canvas.width, canvas.height);
  bind(P.last, "uTex", 0, T.hdr.t); bind(P.last, "uBloom", 1, from.t);
  gl.uniform1f(P.last.u("uTime"), x[35] % 10); full();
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
  page_mesh(shape, vp, vn, ip, inn) {
    const v = gl.createBuffer(), i = gl.createBuffer();
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER, v); gl.bufferData(gl.ARRAY_BUFFER, f32(vp, vn), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, u32(ip, inn), gl.STATIC_DRAW);
    meshes[shape] = { v, i, n: Number(inn) };
  },
  page_rows(layer, shape, p, n) {
    let b = layers[layer][shape];
    if (!b) {
      b = layers[layer][shape] = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: 0 };
      gl.bindVertexArray(b.vao);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshes[shape].i); gl.bindBuffer(gl.ARRAY_BUFFER, meshes[shape].v);
      for (const k of [0, 1]) { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, 3, gl.FLOAT, false, 24, k * 12); }
      gl.bindBuffer(gl.ARRAY_BUFFER, b.buf);
      [3, 3, 3, 3, 4, 4].reduce((at, size, k) => { gl.enableVertexAttribArray(k + 2); gl.vertexAttribPointer(k + 2, size, gl.FLOAT, false, ROW * 4, at); gl.vertexAttribDivisor(k + 2, 1); return at + size * 4; }, 0);
    }
    b.n = Number(n) / ROW;
    if (!b.n) return;
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, b.buf); gl.bufferData(gl.ARRAY_BUFFER, f32(p, n), layer === 2 ? gl.STREAM_DRAW : gl.DYNAMIC_DRAW);
  },
  page_draw: (p, n) => draw(f32(p, n)),
  page_hud: (p, n) => hud(f32(p, n)),
  page_cue: cue,
  page_pcm: (id, p, n) => { pcm[id] = f32(p, n).slice(); },
};

// A tiling noise picture for snow, wood, fur and cloud: two independent fields.
function makeNoise() {
  const N = 512, px = new Uint8Array(N * N * 4);
  for (let c = 0; c < 2; c++) {
    const sum = new Float32Array(N * N); let amp = 1, all = 0, seed = 91 + c * 57;
    const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let cell = 8; cell <= 128; cell *= 2, amp *= 0.52) {
      const g = Float32Array.from({ length: cell * cell }, rnd), k = cell / N; all += amp;
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const a = x * k, b = y * k, i = a | 0, j = b | 0; let u = a - i, v = b - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const i1 = (i + 1) % cell, j1 = (j + 1) % cell;
        sum[y * N + x] += amp * ((g[j * cell + i] * (1 - u) + g[j * cell + i1] * u) * (1 - v) + (g[j1 * cell + i] * (1 - u) + g[j1 * cell + i1] * u) * v);
      }
    }
    for (let i = 0; i < N * N; i++) px[i * 4 + c] = Math.max(0, Math.min(255, ((sum[i] / all - 0.5) * 1.9 + 0.5) * 255));
  }
  // Third channel: inverted distance to the nearest of one point per cell, three sizes deep.
  const sum = new Float32Array(N * N); let seed = 4242; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (const [cell, amp] of [[7, 0.58], [15, 0.28], [31, 0.14]]) {
    const g = Float32Array.from({ length: cell * cell * 2 }, rnd), k = cell / N;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = x * k, b = y * k, i = a | 0, j = b | 0; let best = 9;
      for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const o = (((j + v + cell) % cell) * cell + (i + u + cell) % cell) * 2, dx = i + u + g[o] - a, dy = j + v + g[o + 1] - b, d = dx * dx + dy * dy; if (d < best) best = d; }
      sum[y * N + x] += amp * Math.max(0, 1 - best);
    }
  }
  for (let i = 0; i < N * N; i++) px[i * 4 + 2] = 255 * sum[i];
  noise = texture(gl.RGBA8, N, N, gl.RGBA, gl.UNSIGNED_BYTE, px, gl.LINEAR, gl.REPEAT);
  gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
}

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

// Fewer pixels when the machine cannot keep up, more when it can.
let prev = 0, slow = 0, frames = 0;
function pace(ms) {
  if (ask.has("scale") || document.hidden || ms > 250) return;
  slow += (ms - slow) * 0.06;
  if (++frames < 45) return;
  const s = slow > 21 ? Math.max(0.35, scale * 0.86) : slow < 13 ? Math.min(1, scale * 1.08) : scale;
  if (Math.abs(s - scale) > 0.01) { scale = s; frames = 0; slow = 16.7; }
}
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
