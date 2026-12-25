// How a picture of the ride is made. Loaded after `web/gl.js`, which it shares with the other games.
const PUFF = 10, ROUND = new Set([0, 5, 11, 13]), CARS = 6, MOVING = 6, GLASS = 12, OUT = 18, LAND = 19, SEA = 20, AIRS = 21, INNER = 22, RANGE = 16;
const ONE = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
// The rooms of the six cars: from and to along each, floor and ceiling (`plan.blood`). The tender has none.
const ROOMS = [[-4.95, -2.30], [9, -9], [-6.0, 6.0], [-9.5, 9.5], [-8.5, 8.5], [-5.2, 7.5]].map(([a, b]) => [a, b, 1.15, 3.62]);
// The tunnels and the gallery, as `Line` lays them: how dark, how long, then points along the middle with their metres from the mouth.
const BORES = [
  [1, 100, 710.0, 15.9, -753.2, 0.0, 742.6, 16.3, -746.3, 33.3, 774.5, 16.8, -736.7, 66.7, 805.4, 17.2, -724.2, 100.0],
  [1, 270, 945.5, 70.7, 679.7, 0.0, 911.7, 71.9, 680.1, 33.8, 878.0, 73.1, 681.7, 67.5, 844.8, 74.4, 687.1, 101.2, 813.0, 75.8, 698.3, 135.0, 783.3, 77.2, 714.2, 168.8, 755.3, 78.7, 732.9, 202.5, 727.9, 80.1, 752.6, 236.2, 700.2, 81.6, 771.8, 270.0],
  [1, 140, -492.5, 91.6, 654.4, 0.0, -513.9, 90.4, 636.5, 28.0, -539.2, 89.2, 624.6, 56.0, -566.5, 88.0, 619.0, 84.0, -594.5, 86.9, 617.7, 112.0, -622.4, 85.8, 618.5, 140.0],
  [0.45, 170, -90.8, 104.7, 887.7, 0.0, -118.3, 104.6, 894.3, 28.3, -146.3, 104.4, 898.7, 56.7, -174.6, 104.2, 899.8, 85.0, -202.7, 103.8, 896.9, 113.3, -230.3, 103.2, 890.4, 141.7, -257.0, 102.6, 881.1, 170.0],
];
while (layers.length < INNER + CARS) layers.push([]);
// Squares of the map: tiles[square * 3 + which] is a list of rows by shape. They reuse page_rows with layers of their own.
const TILES = 100, TILE = 180, ACROSS = 24, DOWN = 20; let seen = [];
const spot = (i) => [((i % ACROSS) - ACROSS / 2 + 0.5) * TILE, (((i / ACROSS) | 0) - DOWN / 2 + 0.5) * TILE];
drawing.page_tile = (tile, which, shape, p, n) => { const at = TILES + tile * 3 + which; layers[at] ??= []; drawing.page_rows(at, shape, p, n); };
drawing.page_seen = (p, n) => { seen = [...u32(p, n)]; };
// `prepare` in gl.js makes P.solid of common and solid_fs alone.
GLSL.solid_fs = GLSL.light + "\n" + GLSL.solid_fs;
let shade = null, vast = null, mirror = null, look = null;
function darkness(size) {
  const t = texture(gl.DEPTH_COMPONENT24, size, size, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null, gl.LINEAR, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, t, 0);
  return { t, f, size, m: new Float32Array(16), at: null, old: 0 };
}
function studio() {
  const c = GLSL.common + "\n", l = c + GLSL.light + "\n", plain = (s) => s.replace("#version 300 es", "#version 300 es\n#define FAR_LOOK");
  P.land = program(GLSL.solid_vs, l + GLSL.land_fs); P.water = program(GLSL.solid_vs, l + GLSL.water_fs); P.glass = program(GLSL.solid_vs, l + GLSL.glass_fs);
  P.puff = program(GLSL.puff_vs, c + GLSL.puff_fs); P.below = program(GLSL.solid_vs, plain(l + GLSL.land_fs)); P.under = program(GLSL.solid_vs, plain(c + GLSL.solid_fs));
  shade = darkness(SH); vast = darkness(SH); look = { q: gl.createQuery(), asked: false, wet: true };
}
let count = 0, frame = 0, eye = [0, 0, 0];
function rows(prog, layer, skip) {
  layers[layer]?.forEach((b, s) => {
    if (!b?.n || s === PUFF || skip === s) return;
    gl.uniform1f(prog.u("uRound"), ROUND.has(s) ? 1 : 0);
    gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, meshes[s].n, gl.UNSIGNED_INT, 0, b.n); count += b.n * meshes[s].n / 3;
  });
}
function world(prog, x) {
  for (const [n, at] of [["uEye", 48], ["uRight", 52], ["uUp", 56], ["uFwd", 60], ["uHere", 64], ["uAt", 68]]) gl.uniform4fv(prog.u(n), x.subarray(at, at + 4));
  gl.uniform1f(prog.u("uHour"), x[63]); gl.uniform4fv(prog.u("uSky"), x.subarray(72, 116)); bind(prog, "uNoise", 0, noise);
}
function lights(prog, x) {
  world(prog, x); gl.uniformMatrix4fv(prog.u("uVP"), false, x.subarray(0, 16)); gl.uniformMatrix4fv(prog.u("uNear"), false, x.subarray(16, 32)); gl.uniformMatrix4fv(prog.u("uFar"), false, shade.m); gl.uniformMatrix4fv(prog.u("uVast"), false, vast.m);
  gl.uniform4fv(prog.u("uLamps"), x.subarray(212, 308)); bind(prog, "uShadow", 1, shadow.t); bind(prog, "uShade", 2, shade.t); bind(prog, "uWide", 3, vast.t); gl.uniform1f(prog.u("uAboard"), 0); gl.uniformMatrix4fv(prog.u("uCar"), false, ONE);
  // The nearest tunnel, if it is near.
  let best = 700, bore = null;
  for (const b of BORES) for (let i = 2; i < b.length; i += 4) { const d = Math.hypot(b[i] - eye[0], b[i + 2] - eye[2]); if (d < best) { best = d; bore = b; } }
  gl.uniform4f(prog.u("uBoreHow"), bore ? (bore.length - 2) / 4 : 0, bore?.[1] ?? 0, bore?.[0] ?? 0, 0); if (bore) gl.uniform4fv(prog.u("uBore"), bore.slice(2));
}
// A ball in the picture that `m` makes?
function inside(m, x, y, z, r) {
  for (const [k, sign] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
    const a = m[3] + sign * m[k], b = m[7] + sign * m[4 + k], c = m[11] + sign * m[8 + k], d = m[15] + sign * m[12 + k];
    if (a * x + b * y + c * z + d < -r * Math.hypot(a, b, c)) return false;
  }
  return true;
}
// Furniture is worth its triangles in the car we sit in, or through the windows from close by.
const shows = (x, c) => x[68] === c || x[68] >= CARS && Math.hypot(x[116 + c * 16 + 12] - x[48], x[116 + c * 16 + 13] - x[49], x[116 + c * 16 + 14] - x[50]) < 60;
function train(prog, x, m, ...from) {
  for (let c = 0; c < CARS; c++) {
    const at = 116 + c * 16; if (!inside(m, x[at + 12], x[at + 13] + 2, x[at + 14], 12)) continue;
    gl.uniform1f(prog.u("uAboard"), c + 1); gl.uniform4fv(prog.u("uRoom"), ROOMS[c]); gl.uniformMatrix4fv(prog.u("uCar"), false, x.subarray(at, at + 16)); for (const k of from) if (k !== INNER || shows(x, c)) rows(prog, k + c);
  }
  gl.uniform1f(prog.u("uAboard"), 0); gl.uniformMatrix4fv(prog.u("uCar"), false, ONE);
}
// A box of light from `s` round (x, y, z), `r` wide and `deep`.
function beam(s, x, y, z, r, deep) {
  const l = Math.hypot(s[0], s[2]) || 1, a = [-s[2] / l, 0, s[0] / l], u = [a[1] * -s[2] - a[2] * -s[1], a[2] * -s[0] - a[0] * -s[2], a[0] * -s[1] - a[1] * -s[0]], t = [x, y, z], dot = (p) => p[0] * t[0] + p[1] * t[1] + p[2] * t[2], k = -2 / deep;
  return new Float32Array([a[0] / r, u[0] / r, k * s[0], 0, a[1] / r, u[1] / r, k * s[1], 0, a[2] / r, u[2] / r, k * s[2], 0, -dot(a) / r, -dot(u) / r, -k * dot(s), 1]);
}
function dark(t, m, what) {
  pass(P.depth, t.f, t.size ?? SH, t.size ?? SH); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
  gl.uniformMatrix4fv(P.depth.u("uVP"), false, m); gl.uniformMatrix4fv(P.depth.u("uCar"), false, ONE); what(); gl.disable(gl.POLYGON_OFFSET_FILL);
}
const nearby = (r) => { const out = []; for (let i = 0; i < ACROSS * DOWN; i++) { const [a, b] = spot(i), d = Math.hypot(a - eye[0], b - eye[2]); if (d < r + TILE * 0.75) out.push(i); } return out; };
function shadows(x) {
  const sun = x.subarray(72, 75), deep = x[65] > 0.99 && x[68] < CARS, turned = (t) => !t.at || Math.hypot(sun[0] - t.at[3], sun[1] - t.at[4], sun[2] - t.at[5]) > 0.0004, moved = (t) => !t.at || Math.hypot(eye[0] - t.at[0], eye[1] - t.at[1], eye[2] - t.at[2]), mark = (t) => { t.at = [...eye, ...sun]; t.old = frame; };
  if (x[75] <= 0) return;
  dark(shadow, x.subarray(16, 32), () => { if (!deep) for (const i of nearby(x[71] * 1.2)) rows(P.depth, TILES + i * 3 + (x[68] < CARS ? 1 : 0)); rows(P.depth, OUT); train(P.depth, x, x.subarray(16, 32), 0, ...(x[68] < CARS ? [INNER] : []), MOVING); });
  if (deep) return;
  // The country round us: every third picture is enough, or at once when we have jumped.
  if (moved(shade) > 12 || (frame - shade.old > 2 && (moved(shade) > 0.2 || turned(shade)))) {
    shade.m.set(x.subarray(32, 48)); mark(shade);
    dark(shade, shade.m, () => { for (const i of nearby(230)) rows(P.depth, TILES + i * 3 + 1); rows(P.depth, LAND, RANGE); train(P.depth, x, shade.m, 0); });
  }
  // The mountains on the whole of it: now and then.
  if (!vast.at || Math.hypot(sun[0] - vast.at[3], sun[1] - vast.at[4], sun[2] - vast.at[5]) > 0.05 || (frame - vast.old > 14 && turned(vast))) {
    vast.m.set(beam(sun, 0, 120, 0, 2300, 9000)); mark(vast); dark(vast, vast.m, () => rows(P.depth, LAND));
  }
}
// The country upside down, half as large, for the water to show.
function reflection(x) {
  const w = Math.max(2, W >> 1), h = Math.max(2, Ht >> 1);
  if (mirror?.w !== w || mirror?.h !== h) {
    if (mirror) { gl.deleteFramebuffer(mirror.f); gl.deleteTexture(mirror.t); gl.deleteRenderbuffer(mirror.d); }
    mirror = target(w, h); mirror.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, mirror.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, mirror.d);
  }
  const y = x.slice(); for (let k = 4; k < 8; k++) y[k] = -y[k]; y[49] = -y[49];
  gl.clearColor(0, 0, 0, 0); pass(P.under, mirror.f, w, h); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
  lights(P.under, y); for (const k of seen) rows(P.under, TILES + (k - (k % 3)) + Math.max(1, k % 3)); if (x[68] >= CARS || x[49] < 60) train(P.under, y, y, 0);
  gl.useProgram(P.below.p); lights(P.below, y); rows(P.below, LAND);
}
function draw(x) {
  count = 0; frame++;
  const jump = Math.hypot(x[48] - eye[0], x[49] - eye[1], x[50] - eye[2]) > 20; eye = [x[48], x[49], x[50]];
  seen.sort((a, b) => { const p = spot((a / 3) | 0), q = spot((b / 3) | 0); return Math.hypot(p[0] - eye[0], p[1] - eye[2]) - Math.hypot(q[0] - eye[0], q[1] - eye[2]); });
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  shadows(x);
  // Was there any water in the last picture? Its answer comes a little late, and nobody minds.
  if (look.asked && gl.getQueryParameter(look.q, gl.QUERY_RESULT_AVAILABLE)) { look.wet = gl.getQueryParameter(look.q, gl.QUERY_RESULT) > 0; look.asked = false; }
  const wet = (jump || look.wet) && x[65] < 0.99; if (wet) reflection(x);
  pass(P.solid, T.ms, W, Ht); gl.clear(gl.DEPTH_BUFFER_BIT);
  lights(P.solid, x); train(P.solid, x, x, 0, INNER, MOVING); rows(P.solid, OUT); for (const k of seen) rows(P.solid, TILES + k);
  gl.useProgram(P.land.p); lights(P.land, x); rows(P.land, LAND);
  gl.useProgram(P.water.p); lights(P.water, x); if (mirror) bind(P.water, "uMirror", 4, mirror.t); else bind(P.water, "uMirror", 4, noise); gl.uniform4f(P.water.u("uSeen"), wet ? 1 : 0, 1 / W, 1 / Ht, 0);
  const ask = !look.asked; if (ask) { gl.beginQuery(gl.ANY_SAMPLES_PASSED, look.q); look.asked = true; } rows(P.water, SEA); if (ask) gl.endQuery(gl.ANY_SAMPLES_PASSED);
  gl.useProgram(P.sky.p); gl.depthMask(false); world(P.sky, x); full();
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.useProgram(P.glass.p); lights(P.glass, x); train(P.glass, x, x, GLASS);
  const b = layers[AIRS][PUFF];
  if (b?.n) { gl.useProgram(P.puff.p); world(P.puff, x); gl.uniformMatrix4fv(P.puff.u("uVP"), false, x.subarray(0, 16)); gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, meshes[PUFF].n, gl.UNSIGNED_INT, 0, b.n); }
  gl.disable(gl.BLEND); gl.depthMask(true); finish(x[51]);
}
