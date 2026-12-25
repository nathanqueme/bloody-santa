// The browser's side of the opera: which picture is drawn when, the clock, keys, fingers and the page.
// The house, the people, the piano, the pianist, his fingers and every sound are the Blood module.
// Shapes whose corners are pushed out along their normals: boxes and pills, near and far.
const PUFF = 10, ROUND = new Set([0, 5, 11, 13]);
layers.push([], []);
function solids(prog, which) {
  for (const layer of which) layers[layer].forEach((b, s) => {
    if (!b?.n || s === PUFF) return;
    gl.uniform1f(prog.u("uRound"), ROUND.has(s) ? 1 : 0);
    gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, meshes[s].n, gl.UNSIGNED_INT, 0, b.n);
  });
}
function world(prog, x) {
  gl.uniform3fv(prog.u("uEye"), x.subarray(32, 35)); gl.uniform1f(prog.u("uTime"), x[35]); gl.uniform1f(prog.u("uHouse"), x[47]); gl.uniform3fv(prog.u("uSpot"), x.subarray(48, 51));
  bind(prog, "uNoise", 0, noise);
}
function draw(x) {
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  pass(P.depth, shadow.f, SH, SH); gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
  gl.uniformMatrix4fv(P.depth.u("uVP"), false, x.subarray(16, 32)); solids(P.depth, [1, 2]);
  gl.disable(gl.POLYGON_OFFSET_FILL);

  const s = P.solid;
  pass(s, T.ms, W, Ht); gl.clear(gl.DEPTH_BUFFER_BIT); world(s, x);
  gl.uniformMatrix4fv(s.u("uVP"), false, x.subarray(0, 16)); gl.uniformMatrix4fv(s.u("uLight"), false, x.subarray(16, 32)); gl.uniform4fv(s.u("uLamps"), x.subarray(52, 148));
  bind(s, "uShadow", 1, shadow.t); solids(s, [2, 3, 0]);
  gl.useProgram(P.sky.p); gl.depthMask(false); world(P.sky, x); full();
  const b = layers[4][PUFF];
  if (b?.n) {
    gl.useProgram(P.puff.p); world(P.puff, x); gl.uniformMatrix4fv(P.puff.u("uVP"), false, x.subarray(0, 16));
    gl.uniform3fv(P.puff.u("uRight"), x.subarray(36, 39)); gl.uniform3fv(P.puff.u("uUp"), x.subarray(40, 43));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, meshes[PUFF].n, gl.UNSIGNED_INT, 0, b.n);
    gl.disable(gl.BLEND);
  }
  gl.depthMask(true); finish(x[35]);
}

// Phones allow sound when a finger lifts, not when it lands: ask at every chance until it runs.
for (const k of ["touchend", "pointerup", "click", "keydown"]) addEventListener(k, () => { if (sound.ac?.state !== "running") sound.wake(); }, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => { if (sound.ac) (document.hidden ? sound.ac.suspend() : sound.ac.resume()).catch(() => {}); });

// ---- the page --------------------------------------------------------------
const VIEWS = ["Behind Santa", "Film", "Opera glasses", "On the fingers"], SONGS = ["Violin Concerto", "Violin Romance no. 2", "Appassionata", "Concerto: the Rondo", "Chanson: La neige danse"], CAST = ["Reindeer", "Elf", "Kid", "Yeti", "Santa"];
// What is sung, as `chanson.blood` has it, a syllable at a time.
const LYRICS = ["La |nei|ge |dan|se |sur |les |toits", "Le |vent |fre|don|ne a|vec |moi", "J'ai |mis |mes |bot|tes |du |di|man|che", "Pour |te |cher|cher |sous |les |bran|ches", "Un |ren|ne |pas|se en |sif|flo|tant", "Il |a |per|du |tout |son |temps", "Je |lui |ai |dit : |moi, |je |t'em|mè|ne", "La |lu|ne est |ron|de et |tou|te |plei|ne", "Tour|ne, |tour|ne, |pe|tit |ma|nè|ge", "Les |a|mou|reux |sont |dans |la |nei|ge", "Et |les |lu|tins |dans |leur |sa|lon", "Dan|sent |a|vec |de |gros |bal|lons", "La |nei|ge |dan|se |sur |Pa|ris", "Et |tout |le |mon|de |me |sou|rit", "Si |tu |m'at|tends |près |de |la |Sei|ne", "Je |viens |dans |mon |traî|neau |de |lai|ne", "La |la |la |la |la |la |la |la |la", "La |la |la |la |la |la |la |la |la", "Dans |mon |traî|neau |de |lai|ne"].map((x) => x.split("|"));
let chosen = 0, song = 0, last = [], shown = "", gone = 0, told = 0, view = 0;
function say(text, small, ms = 4200) { const t = $("toast"); t.textContent = text; t.dataset.small = small; t.classList.add("on"); clearTimeout(gone); gone = setTimeout(() => t.classList.remove("on"), ms); }
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
// The words under the picture, lit as they are sung.
let written = -1, lit = -1;
function words(line, sung) {
  const box = $("words"), l = LYRICS[line];
  if (line !== written) { written = line; lit = -1; box.classList.toggle("on", !!l); if (l) box.replaceChildren(...l.map((x) => Object.assign(document.createElement("span"), { textContent: x }))); }
  if (l && sung !== lit) { lit = sung; [...box.children].forEach((x, i) => x.classList.toggle("on", i < sung)); }
}
function hud(x) {
  const [at, long, v, , glare, , , film, who, piece, line, sung] = last = [...x];
  if (playing) document.body.classList.toggle("film", film > 0.5);
  if (who !== chosen) pick(who, true);
  if (piece !== song) mark(piece);
  if (!playing) return;
  words(line, sung);
  const key = [Math.floor(at), v, glare > 0.5, film].join(); if (key === shown) return; shown = key; view = v;
  $("bar").style.transform = `scaleX(${Math.max(0, Math.min(1, at / long))})`; $("time").textContent = at < 0 ? "" : time(Math.min(at, long));
  const now = film ? 1 : v; document.querySelectorAll("[data-view]").forEach((b) => b.classList.toggle("on", +b.dataset.view === now)); $("skip").classList.toggle("on", at < -4); document.body.classList.toggle("music", at > -2 && at < long);
  if (glare > 0.5 && !(told & 1)) { told |= 1; say("Shhh!", "Clap at the very end", 2600); }
  if (at > 0.5 && at < 6 && !(told & 2)) { told |= 2; const by = chosen === 4 ? "you" : "the " + CAST[chosen].toLowerCase(); say(...[["Beethoven, Violin Concerto", `Opus 61, second movement: Larghetto. Violin: ${by}`], ["Beethoven, Romance no. 2", `In F major, opus 50. Violin: ${by}`], ["Beethoven, Appassionata", `Sonata no. 23, the finale. At the piano: ${by}`], [], ["La neige danse", `A new chanson in the style of the forties. Sung by ${by}`]][song], 5200); }
  if (at > 14 && at < 20 && v === 0 && !(told & 4)) { told |= 4; say("Look closer", touch ? "Tap Change view" : "Press C or click Change view", 4600); }
  if (song === 0 && at > RONDO + 1 && at < RONDO + 7 && !(told & 16)) { told |= 16; say("Rondo", "Opus 61, the last movement, without a pause", 4600); }
  if (at > long + 1.5 && !(told & 8)) { told |= 8; say("Bravo!", touch ? "Hold Clap" : "Hold space to clap", 4600); }
}
// Who plays: the same row of buttons on the title and in the hall.
function pick(who, told_) { chosen = who; if (!told_) X.op_tell(H, 10 + who); document.querySelectorAll("[data-who]").forEach((b) => b.classList.toggle("on", +b.dataset.who === who)); }
for (const box of document.querySelectorAll(".who")) CAST.forEach((name, i) => { const b = document.createElement("button"); b.dataset.who = i; b.textContent = name; b.onclick = () => { if (!H) return; pick(i); b.blur(); document.body.classList.remove("menu"); if (playing) say(name, i === 4 ? "You play, and a reindeer keeps your seat" : song === 2 ? "takes over the piano" : song === 4 ? "takes the microphone" : "takes the violin", 2600); }; box.append(b); });
pick(0, true);
// What is played. The rondo by itself is for those who have taken their seat.
const viewName = (i) => i === 3 && song === 4 ? "At the microphone" : VIEWS[i];
const mark = (k) => { song = k; const near = document.querySelector("[data-view='3']"); if (near) near.textContent = viewName(3); document.querySelectorAll("[data-song]").forEach((b) => b.classList.toggle("on", +b.dataset.song === k)); };
for (const box of document.querySelectorAll(".songs")) for (const i of box.id ? [4, 0, 3, 1, 2] : [4, 0, 1, 2]) { const b = document.createElement("button"); b.dataset.song = i; b.textContent = SONGS[i]; b.onclick = () => { if (!H) return; sound.stop(); told = 0; X.op_tell(H, 30 + i); b.blur(); document.body.classList.remove("menu"); }; box.append(b); }
mark(0);
VIEWS.forEach((name, i) => { const b = document.createElement("button"); b.dataset.view = i; b.textContent = name; b.onclick = () => { X.op_tell(H, 20 + i); b.blur(); document.body.classList.remove("menu"); }; $("views").append(b); });
const menu = () => { document.body.classList.toggle("menu"); };
const touch = matchMedia("(pointer: coarse)").matches;
const env = {
  ...drawing, page_draw: (p, n) => draw(f32(p, n)), page_hud: (p, n) => hud(f32(p, n)),
  page_cue: (id, gain, rate) => sound.cue(id, gain, rate), page_mix: (id, gain) => sound.mix(id, gain),
  page_note: (key, hard, soon, hold) => { if (sound.ac) sound.note(key, hard, sound.ac.currentTime + 0.03 + soon, hold); },
  page_bow: (part, key, hard, soon, hold, how) => { if (sound.ac) sound.bow(part, key, hard, sound.ac.currentTime + 0.03 + soon, hold, how); },
  page_sing: (line, hard, soon) => { if (sound.ac) sound.sing(line, hard, sound.ac.currentTime + 0.03 + soon); },
  page_pcm: (id, p, n) => sound.tape(id, f32(p, n).slice()),
};

// ---- hands -----------------------------------------------------------------
let playing = false, early = false;
const fingers = new Map();
function begin() {
  if (!H) { early = true; return; }
  sound.wake(); if (playing) return;
  playing = true; document.body.classList.add("play"); X.op_tell(H, 0);
  say("Second row", "You are Santa. Drag to look around");
}
function again() { told = 0; document.body.classList.remove("menu"); sound.stop(); X.op_tell(H, 0); }
const closer = () => { X.op_tell(H, 2); const film = last[7] > 0.5; if (last[0] < last[1]) say(viewName(film && view !== 1 ? view : (view + 1) % 4), "", 1300); }, skip = () => { if (last[0] < -4) X.op_tell(H, 1); }, clap = (on) => X.op_tell(H, on ? 3 : 4);
addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^(Arrow|Space|Enter)/.test(e.code)) e.preventDefault();
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === "m") return mute();
  if (!playing) { if (/^(Space|Enter|Arrow\w+)$/.test(e.code)) begin(); return; }
  if (k === "c") return closer();
  if (k === "r") return again();
  if (k === "p" || e.code === "Escape") return menu();
  // By place: on a French keyboard these keys write & \u00e9 " ' (
  if (/^(Digit|Numpad)[1-5]$/.test(e.code)) { pick(e.code.slice(-1) - 1); document.body.classList.remove("menu"); return; }
  if (e.code === "Enter") return skip();
  if (e.code === "Space") return clap(true);
  held.add(e.code);
});
addEventListener("keyup", (e) => { if (e.code === "Space" && playing) clap(false); held.delete(e.code); });
addEventListener("blur", () => { held.clear(); fingers.clear(); if (H) clap(false); });
const held = new Set();
canvas.addEventListener("pointerdown", (e) => { e.preventDefault(); if (!playing) return begin(); document.body.classList.remove("menu"); canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, [e.clientX, e.clientY]); });
canvas.addEventListener("pointermove", (e) => {
  const f = fingers.get(e.pointerId); if (!f || fingers.size > 1) return;
  const k = 2.2 / Math.min(innerWidth, 900);
  // The hall is dragged, as a picture would be.
  X.op_look(H, (e.clientX - f[0]) * k, (e.clientY - f[1]) * k); f[0] = e.clientX; f[1] = e.clientY;
});
for (const k of ["pointerup", "pointercancel"]) canvas.addEventListener(k, (e) => fingers.delete(e.pointerId));
canvas.addEventListener("dblclick", () => { if (playing) closer(); });
let rolled = 0;
canvas.addEventListener("wheel", (e) => { e.preventDefault(); const t = performance.now(); if (!playing || t - rolled < 500) return; if (e.deltaY < 0 && view < 3 || e.deltaY > 0 && view === 3) { rolled = t; closer(); } }, { passive: false });
addEventListener("contextmenu", (e) => e.preventDefault());
function mute() { sound.mute(!sound.muted); $("sound").textContent = sound.muted ? "sound off" : "sound on"; $("hush").textContent = sound.muted ? "Sound on" : "Sound off"; }
for (const [id, f] of Object.entries({ start: begin, closer, skip, sound: mute, again, pianist: menu, open: menu, close: menu, hush: mute })) $(id).onclick = () => { f(); $(id).blur(); };
$("clap").addEventListener("pointerdown", (e) => { e.preventDefault(); $("clap").setPointerCapture(e.pointerId); clap(true); });
for (const k of ["pointerup", "pointercancel"]) $("clap").addEventListener(k, () => clap(false));

let prev = 0, heard = 0;
function tick(now) {
  requestAnimationFrame(tick);
  const ms = now - prev; prev = now;
  if (window.held) return;
  pace(ms); resize();
  const yaw = (held.has("ArrowLeft") || held.has("KeyA") ? 1 : 0) - (held.has("ArrowRight") || held.has("KeyD") ? 1 : 0), nod = (held.has("ArrowUp") || held.has("KeyW") ? 1 : 0) - (held.has("ArrowDown") || held.has("KeyS") ? 1 : 0);
  if (yaw || nod) X.op_look(H, yaw * ms * 0.0013, nod * ms * 0.0010);
  // Once there is sound, its clock is the only one: fingers and notes never drift apart.
  let dt = Math.min(ms / 1000, 0.1);
  if (sound.ac?.state === "running") { const t = sound.ac.currentTime; if (heard) dt = Math.max(0, Math.min(t - heard, 0.5)); heard = t; } else heard = 0;
  X.op_frame(H, dt, innerWidth / innerHeight);
}
(async () => {
  if (!gl) { $("note").textContent = "This needs a browser with WebGL 2."; return; }
  scale = +(ask.get("scale") ?? 0.75);
  prepare(); P.puff = program(GLSL.puff_vs, GLSL.common + "\n" + GLSL.puff_fs); makeNoise();
  const { instance } = await WebAssembly.instantiate(Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0)), { env });
  X = instance.exports; X.__wasm_call_ctors?.();
  H = X.op_open();
  window.opera = { X, H, last: () => last, begin, draw: (dt) => { resize(); X.op_frame(H, dt, innerWidth / innerHeight); } };
  resize(); X.op_frame(H, 0.016, innerWidth / innerHeight);
  document.body.classList.add("ready");
  requestAnimationFrame((t) => { prev = t; tick(t); });
  // Sounds after the first pictures, one at a time.
  for (let i = 0; i < SOUNDS; i++) { await new Promise((r) => setTimeout(r, 15)); X.op_sound(i); }
  if (early) begin();
})().catch((e) => { $("note").textContent = "It broke: " + e.message; console.error(e); });
