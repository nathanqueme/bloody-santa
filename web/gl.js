// The WebGL both games share: programs, targets, meshes, rows of solids, bloom, and a noise picture.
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
const bind = (prog, name, unit, t) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(prog.u(name), unit); };
function pass(prog, to, w, h) { gl.useProgram(prog.p); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); }
const full = () => { gl.bindVertexArray(null); gl.drawArrays(gl.TRIANGLES, 0, 3); };
// The picture out of the multisampled target, bloomed and developed onto the page.
function finish(time) {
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
  gl.uniform1f(P.last.u("uTime"), time % 10); full();
}
const drawing = {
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

// Fewer pixels when the machine cannot keep up, more when it can.
let slow = 0, frames = 0;
function pace(ms) {
  if (ask.has("scale") || document.hidden || ms > 250) return;
  slow += (ms - slow) * 0.06;
  if (++frames < 45) return;
  const s = slow > 21 ? Math.max(0.35, scale * 0.86) : slow < 13 ? Math.min(1, scale * 1.08) : scale;
  if (Math.abs(s - scale) > 0.01) { scale = s; frames = 0; slow = 16.7; }
}
