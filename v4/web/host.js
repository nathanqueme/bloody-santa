// The browser's side of the ride: keys, fingers, the menu and the clock. The train, the country and every sound are the Blood module.

// Phones allow sound when a finger lifts, not when it lands: ask at every chance until it runs.
for (const k of ["touchend", "pointerup", "click", "keydown"]) addEventListener(k, () => { if (sound.ac?.state !== "running") sound.wake(); }, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => { if (sound.ac) (document.hidden ? sound.ac.suspend() : sound.ac.resume()).catch(() => {}); });

// ---- the page --------------------------------------------------------------
const VIEWS = ["Window seat", "The carriage", "Driver's cab", "Dining car", "Back platform", "On the roof", "Outside", "Film"];
const CHOICES = { views: [VIEWS, 20], hours: [["As it goes", "Morning", "Midday", "Golden hour", "Dusk", "Night"], 30], skies: [["As it comes", "Clear", "Snow"], 40], paces: [["Easy", "Usual", "Late"], 10] };
const touch = matchMedia("(pointer: coarse)").matches;
let last = [], shown = "", gone = 0, told = 0, hour = 0, playing = false, early = false, moved = 0;
function say(text, small, ms = 4200) { const t = $("toast"); t.textContent = text; t.dataset.small = small; t.classList.add("on"); clearTimeout(gone); gone = setTimeout(() => t.classList.remove("on"), ms); }
const at = () => (last[5] > 0.5 ? 7 : last[4]);
function hud(x) {
  const [s, long, v, time, view, film, wait, , pace, passing, sky] = last = [...x];
  document.body.classList.toggle("film", playing && film > 0.5);
  if (!playing) return;
  const min = Math.floor(time * 12) * 5, key = [Math.round(v * 3.6), min, view, film, pace, passing, sky, hour].join();
  if (key !== shown) {
    shown = key; $("time").textContent = `${Math.floor(min / 60) % 24}:${String(min % 60).padStart(2, "0")}, ${Math.round(v * 3.6)} km/h`;
    const on = { views: at(), hours: passing ? 0 : hour, skies: sky, paces: pace };
    for (const k in on) [...$(k).children].forEach((b, i) => b.classList.toggle("on", i === on[k]));
  }
  // Once each.
  const off = (to) => ((to - s + long * 1.5) % long) - long / 2;
  for (const [bit, place, name, small] of [[1, 2300, "The viaduct", "Look out on the right"], [2, 3300, "The pass", "104 metres above the sea, and the snow is deep"], [4, 6040, "The long bridge", "The sea on one side, the fjord on the other"]]) if (!(told & bit) && Math.abs(off(place)) < 15) { told |= bit; say(name, small, 4600); }
}
for (const [id, [names, from]] of Object.entries(CHOICES)) $(id).append(...names.map((name, i) => { const b = document.createElement("button"); b.textContent = name; b.onclick = () => { if (id === "hours") hour = i; X.tr_tell(H, from + i); shown = ""; b.blur(); if (id === "views") shut(); }; return b; }));
const menu = () => document.body.classList.toggle("menu"), shut = () => document.body.classList.remove("menu");
const env = {
  ...drawing, page_draw: (p, n) => draw(f32(p, n)), page_hud: (p, n) => hud(f32(p, n)),
  page_cue: (id, gain, rate) => sound.cue(id, gain, rate), page_hear: (p, n) => sound.hear(f32(p, n)), page_pcm: (id, p, n) => sound.tape(id, f32(p, n).slice()),
};

// ---- hands -----------------------------------------------------------------
const fingers = new Map(), held = new Set();
function begin() {
  if (!H) { early = true; return; }
  sound.wake(); if (playing) return;
  playing = true; document.body.classList.add("play"); X.tr_tell(H, 0);
  say("All aboard", touch ? "Drag to look around" : "Drag to look around, C changes the view");
}
function again() { told = 0; shut(); X.tr_tell(H, 0); }
function next() { X.tr_tell(H, 1); const film = last[5] > 0.5; say(VIEWS[film && last[4] !== 7 ? last[4] : (last[4] + 1) % 8], "", 1500); }
const whistle = (on) => X.tr_tell(H, on ? 2 : 3);
function mute() { sound.mute(!sound.muted); $("sound").textContent = sound.muted ? "sound off" : "sound on"; $("hush").textContent = sound.muted ? "Sound on" : "Sound off"; }
let songs = 1;
function music() { songs = songs ? 0 : 1; sound.tune(songs); $("music").textContent = songs ? "Music off" : "Music on"; }
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  const k = e.key.toLowerCase(); moved = performance.now();
  if (k === "m") return mute();
  if (!playing) { if (/^(Space|Enter|Arrow\w+)$/.test(e.code)) begin(); return; }
  if (k === "n") return music();
  if (k === "c") return next();
  if (k === "r") return again();
  if (e.code === "Escape") return menu();
  // By place: on a French keyboard these keys write other signs.
  if (/^(Digit|Numpad)[1-8]$/.test(e.code)) { X.tr_tell(H, 19 + +e.code.slice(-1)); say(VIEWS[e.code.slice(-1) - 1], "", 1500); return shut(); }
  if (e.code === "Space") return whistle(true);
  held.add(e.code);
});
addEventListener("keyup", (e) => { if (e.code === "Space" && playing) whistle(false); held.delete(e.code); });
addEventListener("blur", () => { held.clear(); fingers.clear(); if (H) whistle(false); });
addEventListener("pointermove", () => { moved = performance.now(); }, { passive: true });
canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); if (!playing) return begin(); shut(); canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); });
canvas.addEventListener("pointermove", (e) => {
  const f = fingers.get(e.pointerId); if (!f || fingers.size > 1) return;
  const k = 2.2 / Math.min(innerWidth, 900);
  // The country is dragged, as a picture would be.
  X.tr_look(H, (e.clientX - f[0]) * k, (e.clientY - f[1]) * k); f[0] = e.clientX; f[1] = e.clientY;
});
for (const k of ["pointerup", "pointercancel"]) canvas.addEventListener(k, (e) => fingers.delete(e.pointerId));
addEventListener("contextmenu", (e) => e.preventDefault());
for (const [id, f] of Object.entries({ start: begin, next, open: menu, close: shut, sound: mute, hush: mute, music, again })) $(id).onclick = () => { f(); $(id).blur(); };
$("whistle").addEventListener("pointerdown", (e) => { e.preventDefault(); $("whistle").setPointerCapture(e.pointerId); whistle(true); });
for (const k of ["pointerup", "pointercancel"]) $("whistle").addEventListener(k, () => whistle(false));

let prev = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const ms = now - prev; prev = now;
  if (window.held) return;
  pace(ms); resize(); document.body.classList.toggle("calm", now - moved > 5000);
  const yaw = (held.has("ArrowLeft") || held.has("KeyA") ? 1 : 0) - (held.has("ArrowRight") || held.has("KeyD") ? 1 : 0), nod = (held.has("ArrowUp") || held.has("KeyW") ? 1 : 0) - (held.has("ArrowDown") || held.has("KeyS") ? 1 : 0);
  if (yaw || nod) X.tr_look(H, yaw * ms * 0.0013, nod * ms * 0.0010);
  X.tr_frame(H, Math.min(ms / 1000, 0.1), innerWidth / innerHeight);
}
(async () => {
  if (!gl) { $("note").textContent = "This needs a browser with WebGL 2."; return; }
  scale = +(ask.get("scale") ?? 0.75);
  prepare(); studio(); makeNoise(); music(); music();
  const { instance } = await WebAssembly.instantiate(Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0)), { env });
  X = instance.exports; X.__wasm_call_ctors?.();
  H = X.tr_open();
  window.rails = { X, H, last: () => last, begin, draw: (dt) => { resize(); X.tr_frame(H, dt, innerWidth / innerHeight); } };
  resize(); X.tr_frame(H, 0.016, innerWidth / innerHeight);
  document.body.classList.add("ready");
  if (early) begin();
  requestAnimationFrame((t) => { prev = t; tick(t); });
  // Sounds after the first pictures, one at a time.
  for (let i = 0; i < SOUNDS; i++) { await new Promise((r) => setTimeout(r, 15)); X.tr_sound(i); }
})().catch((e) => { $("note").textContent = "It broke: " + e.message; console.error(e); });
