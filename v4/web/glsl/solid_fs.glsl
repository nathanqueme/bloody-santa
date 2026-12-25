// Everything that is a solid, by the number of its surface: the first game's 0 to 12, the valley's 20 to 27, and the ride's own from 32.
// Wood along the longest side of a thing: `w.x` across the grain, `w.y` along it.
vec2 along() {
  vec3 a = abs(vLN);
  return a.y > a.x && a.y > a.z ? (vHalf.x > vHalf.z ? vL.zx : vL.xz) : a.x > a.z ? (vHalf.y > vHalf.z ? vL.zy : vL.yz) : (vHalf.y > vHalf.x ? vL.xy : vL.yx);
}
void main() {
  int mat = int(vHue.w + 0.5);
  float far = length(uEye.xyz - vP);
  vec3 v = (uEye.xyz - vP) / far;
  Skin k = skin(vHue.rgb, normalize(vN), 0.45);
  if (!gl_FrontFacing && dot(k.n, v) < -0.15) k.n = -k.n;
  vec2 q = face(vL, vLN); float white = winter(vP.y);
  if (mat == 32 || mat == 2) {
    vec2 w = along(); float fine = smoothstep(9.0, 2.0, far), wide = mat == 2 ? 0.34 : 0.62;
    float plank = floor(w.x / wide), at = fract(w.x / wide), id = hash(vec2(plank, 3.0) + floor(vHalf.xy * 9.0)), cell = floor(w.y / 2.6 + id * 4.0);
    float a = texture(uNoise, vec2(w.x * 1.6 + id * 7.0, w.y * 0.10 + id)).r, b = texture(uNoise, vec2(w.x * 7.5 + id, w.y * 0.32)).g;
    if (mat == 2) {
      k.c *= mix(0.62, 1.30, a) * (0.80 + 0.38 * hash(vec2(plank, cell)));
      float seam = min(smoothstep(0.0, 0.045, at) * smoothstep(1.0, 0.955, at), smoothstep(0.0, 0.008, fract(w.y / 2.6 + id * 4.0)));
      k.c *= mix(mix(0.30, 1.0, seam), 0.93, smoothstep(20.0, 90.0, far)); k.rough = 0.6;
    } else {
      // Rings that run with the wood, dark pores, and lacquer over it all.
      float ring = 0.5 + 0.5 * sin((a * 9.0 + w.x * 14.0) * 3.1416);
      k.c *= (0.70 + 0.44 * a + (0.16 * ring + 0.22 * (b - 0.5)) * fine) * (0.90 + 0.18 * id);
      k.c.gb *= mix(vec2(0.90, 0.80), vec2(1.0), a); k.rough = 0.22 + 0.10 * b; k.spec = 0.045; k.mirror = 0.95; k.sheen = 0.10;
    }
  } else if (mat == 33) {
    // Plush: buttons where it is wide, stripes, and a nap that catches the light at its edge.
    float nap = texture(uNoise, q * 2.1).r, near = smoothstep(7.0, 2.5, far); vec2 b = q / vec2(0.22, 0.20); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = fract(b) - 0.5;
    float big = step(0.17, min(max(vHalf.x, vHalf.z), max(vHalf.y, min(vHalf.x, vHalf.z)))) * step(vHalf.w + 0.03, 0.5) * step(abs(vLN.y), 0.95), r = length(f);
    float tuft = big * near; k.c *= 0.76 + 0.44 * nap; k.c *= 1.0 - tuft * 0.55 * smoothstep(0.24, 0.02, r) - tuft * 0.16 * smoothstep(0.10, 0.0, abs(abs(f.x) - abs(f.y)));
    k.c *= 1.0 + 0.10 * sin(q.x * 115.0) * smoothstep(3.2, 1.0, far); k.sheen = 1.25; k.wrap = 0.25; k.rough = 0.85; k.spec = 0.02;
  } else if (mat == 34 || mat == 12) {
    k.metal = 1.0; k.rough = 0.20 + 0.12 * texture(uNoise, vL.xz * 2.0 + vL.y * 0.7).g; k.c = mix(k.c, k.c * k.c, 0.25) * 1.08;
  } else if (mat == 35) {
    k.rough = 0.13; k.spec = 0.055; k.mirror = 1.05; k.c *= 0.94 + 0.12 * texture(uNoise, q * 0.4).r;
    // A little dust low down.
    if (uAboard > 0.5) k.c = mix(k.c, vec3(0.16, 0.12, 0.09), 0.30 * smoothstep(1.5, 0.3, vC.y) * texture(uNoise, vC.zy * vec2(0.3, 0.8)).r);
  } else if (mat == 36) {
    // Each lights up at its own moment in the dusk. By day a window is a dark mirror, a lamp is cream.
    float own = hash(floor(vP.xz * 0.35) + 3.0), on = uAboard > 0.5 ? max(uHere.x, uHere.y) : smoothstep(0.12 + 0.55 * own, 0.30 + 0.55 * own, uHere.x);
    if (uAboard < 0.5) on = max(on, under(vP));
    k.glow = k.c * (0.10 + 2.7 * on) * (0.92 + 0.08 * sin(uTime * 1.7 + own * 40.0)); k.c = mix(uAboard > 0.5 ? k.c * 0.62 : k.c * 0.20 + vec3(0.02, 0.03, 0.05), k.c * 0.2, on); k.rough = 0.12; k.spec = 0.06; k.mirror = 1.0 - 0.7 * on;
  } else if (mat == 38) {
    // Leaves: a crowd of light and dark, bright where the sun is behind them.
    float a = texture(uNoise, vL.xz * 0.9 + vL.y * 0.53).r, b = texture(uNoise, vP.xz * 0.055 + 0.2).g, d = texture(uNoise, vL.xy * 2.3 + vL.z * 1.7).b;
    k.c *= (0.58 + 0.62 * a + 0.30 * d) * mix(vec3(0.86, 0.94, 1.0), vec3(1.16, 1.02, 0.85), b); k.n = normalize(k.n + (vec3(a, d, b) - 0.5) * 0.9);
    k.c *= 0.72 + 0.28 * smoothstep(-0.9, 0.5, vLN.y); k.wrap = 0.42; k.soft = 1.5; k.rough = 0.9; k.spec = 0.02; k.mirror = 0.3;
  } else if (mat == 39) {
    float a = texture(uNoise, vL.xz * 3.1 + vL.y * 0.4).r, up = clamp(vL.y / max(vHalf.y, 0.05) * 0.5 + 0.5, 0.0, 1.0);
    k.c *= (0.62 + 0.55 * a) * (0.70 + 0.42 * up); k.wrap = 0.35; k.soft = 1.1; k.sheen = 0.3; k.rough = 0.9; k.spec = 0.02; k.mirror = 0.3;
    k.c = mix(k.c, vec3(0.88, 0.91, 0.98), white * smoothstep(0.35, 0.7, k.n.y));
  } else if (mat == 40) {
    float a = fbm(vP.xz * 0.05 + vP.y * 0.031), b = texture(uNoise, vec2(vP.x + vP.z, vP.y * 2.6) * 0.21).r, d = texture(uNoise, vP.xz * 0.35 + vP.y * 0.27).b;
    k.c *= (0.62 + 0.45 * a + 0.42 * b) * mix(vec3(0.92, 0.96, 1.06), vec3(1.10, 1.0, 0.88), a); k.c *= 0.75 + 0.4 * d; k.n = normalize(k.n + (vec3(b, a, d) - 0.5) * 0.75);
    // Moss below, snow above.
    k.c = mix(k.c, vec3(0.115, 0.145, 0.035) * (0.7 + 0.6 * d), smoothstep(0.45, 0.85, k.n.y + 0.5 * (a - 0.5)) * 0.75 * (1.0 - white));
    float lies = white * smoothstep(0.42, 0.62, k.n.y + 0.35 * (b - 0.5)); k.c = mix(k.c, vec3(0.88, 0.91, 0.98), lies); k.rough = 0.88; k.soft = 0.2 * lies; k.mirror = 0.4;
  } else if (mat == 41) {
    vec2 g = vP.xz * 9.0 + vP.y * 5.0; float near = smoothstep(16.0, 4.0, far), a = hash(floor(g)), b = texture(uNoise, vP.xz * 0.8).b, d = texture(uNoise, vP.xz * 0.21).r;
    k.c *= mix(0.95, 0.60 + 0.75 * a, near) * (0.55 + 0.75 * b); k.n = normalize(k.n + (vec3(a, 0.5, hash(floor(g) + 9.0)) - 0.5) * 0.7 * near);
    k.c = mix(k.c, vec3(0.86, 0.89, 0.97), white * smoothstep(0.28, 0.62, d + 0.35 * white) * smoothstep(0.3, 0.7, k.n.y)); k.rough = 0.92; k.mirror = 0.3;
  } else if (mat == 42) {
    // Woven, with a border where the piece ends.
    vec2 h = face(vHalf.xyz, vLN), e = h - abs(q); float edge = min(e.x, e.y), near = smoothstep(4.0, 1.2, far), a = texture(uNoise, q * 1.3).r;
    k.c *= 0.84 + 0.26 * a; k.c *= 1.0 + 0.16 * near * sin(q.x * 420.0) * sin(q.y * 420.0);
    if (min(h.x, h.y) > 0.25) { float line = smoothstep(0.012, 0.004, abs(edge - 0.075)) + smoothstep(0.022, 0.012, abs(edge - 0.12)); k.c = mix(k.c, vec3(0.80, 0.56, 0.25), 0.65 * clamp(line, 0.0, 1.0)); }
    k.sheen = 0.55; k.wrap = 0.25; k.soft = 0.5; k.rough = 0.95; k.spec = 0.015; k.mirror = 0.0;
  } else if (mat == 43) {
    vec2 t = vec2(abs(vLN.x) > abs(vLN.z) ? vL.z : vL.x, vL.y * 1.35) / vec2(0.26, 0.20); t.x += 0.5 * mod(floor(t.y), 2.0); vec2 f = fract(t); float near = smoothstep(55.0, 18.0, far), id = hash(floor(t)), a = texture(uNoise, vP.xz * 0.35 + vP.y * 0.2).r;
    float snowy = smoothstep(0.75, 0.90, min(vHue.r, min(vHue.g, vHue.b)));
    vec3 tile = k.c * (0.74 + 0.46 * id) * (0.80 + 0.30 * a) * mix(1.0, smoothstep(0.0, 0.30, f.y) * 0.45 + 0.60, near); tile *= mix(1.0, smoothstep(0.0, 0.10, f.x) * 0.3 + 0.7, near);
    k.c = mix(tile, k.c * (0.92 + 0.10 * a), snowy); float lies = white * smoothstep(0.24, 0.55, k.n.y + 0.30 * (a - 0.5)); k.c = mix(k.c, vec3(0.90, 0.92, 0.99), lies);
    k.rough = mix(0.62, 0.9, max(lies, snowy)); k.soft = 0.25 * max(lies, snowy); k.wrap = 0.2 * max(lies, snowy); k.mirror = 0.5;
  } else if (mat == 44) {
    float a = texture(uNoise, vL.xz * 1.9 + vL.y * 1.3).r; k.c = k.c * (0.70 + 0.55 * a) + 0.006; k.rough = 0.34 + 0.25 * a; k.spec = 0.06; k.mirror = 0.9;
  } else if (mat == 45) {
    float a = texture(uNoise, q * 0.9 + vec2(0.0, -uTime * 0.10)).r, b = texture(uNoise, q * 2.3 + vec2(uTime * 0.05, -uTime * 0.16)).g, heat = smoothstep(0.25, 0.80, a * 0.6 + b * 0.5);
    k.glow = mix(vec3(0.75, 0.07, 0.01), vec3(5.0, 2.1, 0.45), heat * heat) * k.c * (0.88 + 0.12 * sin(uTime * 9.0 + sin(uTime * 5.3) * 2.0)); k.c = vec3(0.03); k.mirror = 0.0;
  } else if (mat == 1 || mat == 20) {
    float a = fbm(vP.xz * 0.021), b = texture(uNoise, vP.xz * 0.9).r, near = smoothstep(70.0, 12.0, far);
    k.n = normalize(k.n + vec3(slopeOf(vP.xz * 0.23, 0.02), 0.0).xzy * 0.55 * near); k.c *= 0.90 + 0.10 * a + 0.05 * b; k.soft = 0.30; k.wrap = 0.25; k.rough = 0.8; k.mirror = 0.4;
    k.glow = SUNLIGHT * step(0.9965, grain(floor(vP.xz * 60.0))) * pow(max(dot(reflect(-v, k.n), uSun), 0.0), 3.0) * near;
  } else if (mat == 3) {
    k.c *= 0.86 + 0.14 * smoothstep(0.0, 0.2, fract(vL.y * 3.4)); k.c *= 0.92 + 0.14 * texture(uNoise, q * 0.3).r; k.rough = 0.7;
  } else if (mat == 4) {
    float s = vHalf.x > vHalf.y * 1.4 ? vL.x * 1.3 + (vL.y + vL.z) * 0.6 : vL.y * 1.35 + atan(vL.z, vL.x) / 6.2831853, e = abs(fract(s) - 0.5) * 2.0, w = fwidth(s) * 2.0;
    k.c = mix(vec3(0.72, 0.02, 0.03), vec3(0.95), smoothstep(0.5 - w, 0.5 + w, e)); k.rough = 0.25;
  } else if (mat == 5) {
    k.glow = k.c * 2.8 * (0.90 + 0.10 * sin(uTime * 2.0 + dot(floor(vL * 2.0), vec3(2.1, 1.0, 1.7)))) * mix(0.55, 1.0, max(uHere.x, uHere.y)); k.c *= 0.4;
  } else if (mat == 6) {
    vec2 b = q / vec2(0.30, 0.105); b.x += 0.5 * mod(floor(b.y), 2.0); vec2 f = fract(b), id = floor(b); float m = min(smoothstep(0.0, 0.06, f.x) * smoothstep(1.0, 0.94, f.x), smoothstep(0.0, 0.13, f.y) * smoothstep(1.0, 0.87, f.y));
    vec3 one = k.c * (0.62 + 0.80 * hash(id)) * (0.85 + 0.3 * texture(uNoise, q * 0.5).r); k.c = mix(mix(vec3(0.42, 0.36, 0.31), one, m), k.c * 1.03, smoothstep(14.0, 60.0, far)); k.rough = 0.85;
  } else if (mat == 7) { k.rough = 0.10; k.spec = 0.05; }
  else if (mat == 8) { k.c *= 0.86 + 0.28 * texture(uNoise, vL.xy * 2.3 + vL.z * 1.7).g; k.sheen = 0.50; k.soft = 0.25; k.wrap = 0.22; k.rough = 0.95; k.spec = 0.02; k.mirror = 0.0; }
  else if (mat == 9) {
    float b = min(vHalf.x, vHalf.z) * 0.17; vec2 a = abs(vL.xz);
    if (min(a.x, a.y) < b && (abs(vLN.y) > 0.5 || (abs(vLN.x) > 0.5 ? a.y : a.x) < b)) { k.c = vec3(1.0, 0.63, 0.17); k.rough = 0.25; k.metal = 0.7; } else k.rough = 0.4;
  } else if (mat == 10) { k.rough = 0.08; k.spec = 0.08; k.soft = 0.8; k.glow = k.c * 0.04; }
  else if (mat == 11) {
    // Dark needles in tiers, and the snow lying where it can, high up.
    float t = texture(uNoise, vP.xz * 0.6 + vP.y * 0.13).r, a = texture(uNoise, vL.xz * 1.5 + vL.y * 2.0).g, own = texture(uNoise, vP.xz * 0.013).g;
    k.c *= (0.55 + 0.95 * a) * mix(vec3(0.80, 0.95, 1.12), vec3(1.25, 1.08, 0.75), own);
    k.c = mix(k.c, vec3(0.88, 0.91, 1.0), white * smoothstep(0.60 - 0.12 * white, 0.84, t * 0.62 + 0.62 * k.n.y) * 0.95); k.wrap = 0.30; k.soft = 0.45; k.rough = 0.92; k.spec = 0.02; k.mirror = 0.25;
  } else if (mat == 22) {
    vec2 w = abs(vLN.y) > 0.75 && vHalf.y < 0.3 ? vL.zx : vec2(atan(vL.z, vL.x) * max(vHalf.x, 0.3), vL.y); float a = texture(uNoise, w * vec2(2.6, 0.16)).r, b = texture(uNoise, w * vec2(6.5, 0.42) + 0.3).g;
    k.c *= 0.42 + 0.72 * a + 0.38 * b; k.sheen = 0.35; k.wrap = 0.25; k.soft = 0.35; k.rough = 0.85; k.mirror = 0.2;
  } else if (mat == 23) {
    vec2 a = vL.xy / max(vHalf.xy, 0.01); float on = smoothstep(0.1, 0.7, uHere.x); k.glow = k.c * 1.9 * on * (0.72 + 0.28 * a.y) * mix(1.0, 0.55, smoothstep(0.45, 0.95, abs(a.x))); k.c = vec3(0.03, 0.045, 0.07); k.rough = 0.1; k.spec = 0.06;
  } else if (mat == 25) {
    vec2 b = q / vec2(0.62, 0.36); b.x += 0.5 * mod(floor(b.y), 2.0) + 0.15 * sin(floor(b.y) * 7.0); vec2 f = fract(b), id = floor(b);
    float m = min(smoothstep(0.0, 0.05, f.x) * smoothstep(1.0, 0.95, f.x), smoothstep(0.0, 0.08, f.y) * smoothstep(1.0, 0.92, f.y)), a = texture(uNoise, q * 0.7).r, old = fbm(vP.xz * 0.03 + vP.y * 0.05);
    k.c *= mix(0.62, 0.80 + 0.36 * hash(id), max(m, smoothstep(20.0, 80.0, far))) * (0.75 + 0.5 * a) * (0.80 + 0.36 * old); k.rough = 0.9; k.mirror = 0.4;
    k.c = mix(k.c, vec3(0.88, 0.91, 0.98), white * smoothstep(0.55, 0.8, k.n.y));
  } else if (mat == 26) { k.rough = 0.12; k.spec = 0.06; }
  else if (mat == 27) k.rough = 0.6;
  vec3 col = shine(k);
  o = vec4(uAboard > 0.5 && inside() > 0.5 && uAt.x < 5.5 ? col : air(col, vP), 1.0);
}
