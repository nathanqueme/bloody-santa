in vec3 vP, vN, vL, vLN;
in float vTag;
flat in vec4 vHue;
flat in vec3 vHalf;
uniform mat4 uLight;
uniform highp sampler2DShadow uShadow;
// Lamps: place and reach, then colour.
uniform vec4 uLamps[24];
out vec4 o;
// 1 in the light of the great lamp, 0 outside its circle or behind something.
float spot(vec3 p, vec3 n, out float ring) {
  vec4 q = uLight * vec4(p + n * 0.006, 1.0);
  vec3 c = q.xyz / q.w; ring = length(c.xy);
  float edge = smoothstep(1.0, 0.72, ring); if (edge <= 0.0 || q.w < 0.0) return 0.0;
  c = c * 0.5 + 0.5;
  float a = hash(gl_FragCoord.xy) * 6.283, s = 0.0; mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
  const vec2 K[8] = vec2[8](vec2(0.1, 0.2), vec2(-0.7, 0.3), vec2(0.6, -0.6), vec2(0.3, 0.9), vec2(-0.4, -0.8), vec2(0.95, 0.2), vec2(-0.2, -0.3), vec2(-0.9, -0.3));
  for (int i = 0; i < 8; i++) s += texture(uShadow, vec3(c.xy + r * K[i] * 0.0011, c.z - 0.00035));
  return edge * s / 8.0;
}
vec2 face(vec3 l, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? l.xz : a.x > a.z ? l.zy : l.xy; }
vec2 slopeOf(vec2 p, float k) { return vec2(texture(uNoise, p + vec2(k, 0.0)).r - texture(uNoise, p - vec2(k, 0.0)).r, texture(uNoise, p + vec2(0.0, k)).r - texture(uNoise, p - vec2(0.0, k)).r); }
// Carved scrolls: height at `p`, a metre holding about three of them, mirrored so that it always closes.
float carved(vec2 p) {
  p *= 3.0; vec2 f = abs(fract(p) - 0.5); vec2 c = f - vec2(0.25, 0.22);
  float r = length(c), a = atan(c.y, c.x);
  float leaf = smoothstep(0.10, 0.0, abs(r - 0.13 - 0.05 * sin(a * 3.0 + 1.0)) - 0.02) ;
  float curl = smoothstep(0.06, 0.0, abs(r - 0.045 - 0.010 * a) - 0.008);
  float bead = smoothstep(0.045, 0.02, length(vec2(fract(p.x * 4.0) - 0.5, (f.y - 0.47) * 4.0)) * 0.12);
  return max(max(leaf, curl), bead);
}
void main() {
  int mat = int(vHue.w + 0.5);
  vec3 n = normalize(vN), v = normalize(uEye - vP), c = vHue.rgb, glow = vec3(0.0), g0 = n;
  float far = length(uEye - vP);
  vec2 q = face(vL, vLN);
  float rough = 0.55, sheen = 0.0, soft = 0.0, spec = 0.04, wrap = 0.0, metal = 0.0, mirror = 1.0;
  if (mat == 2) {
    vec2 w = vHalf.z > vHalf.x ? vL.xz : vL.zx; if (abs(vLN.y) < 0.5) w = vec2(vL.y * 1.6, vHalf.z > vHalf.x ? vL.z : vL.x);
    float grain = texture(uNoise, vec2(w.x * 2.7, w.y * 0.14)).r, fine = texture(uNoise, vec2(w.x * 9.0, w.y * 0.5)).g;
    c *= 0.55 + 0.6 * grain + 0.25 * fine; rough = 0.35;
  } else if (mat == 5) { glow = c * 3.2; c *= 0.3; }
  else if (mat == 44) { glow = c * (0.03 + 3.4 * uHouse); c *= 0.3; }
  else if (mat == 8) { c *= 0.86 + 0.28 * texture(uNoise, vL.xy * 2.3 + vL.z * 1.7).g; sheen = 0.45; wrap = 0.2; rough = 0.95; }
  else if (mat == 12) { rough = 0.22; metal = 1.0; }
  else if (mat == 30) {
    float nap = texture(uNoise, q * 1.7).r; c *= 0.75 + 0.45 * nap; sheen = 1.5; wrap = 0.25; rough = 0.85; spec = 0.02;
  } else if (mat == 31) {
    // Folds: round where they come forward, dark between.
    float w = (abs(vLN.x) > 0.7 ? vL.z : vL.x) * 7.5 + 0.8 * texture(uNoise, vec2(vL.x * 0.21, vL.y * 0.02)).r * 6.0, s = sin(w), d = cos(w);
    vec3 along = normalize(cross(vec3(0.0, 1.0, 0.0), g0) + 1e-5);
    n = normalize(n + along * d * 0.95); c *= 0.30 + 0.70 * smoothstep(-1.0, 0.7, s); c *= 0.85 + 0.3 * texture(uNoise, vec2(w * 0.4, vL.y * 0.2)).g;
    sheen = 1.1; wrap = 0.25; rough = 0.8; spec = 0.02;
  } else if (mat == 32) {
    float near = smoothstep(26.0, 5.0, far), h = carved(q), e = 0.008;
    vec2 s = vec2(carved(q + vec2(e, 0.0)) - h, carved(q + vec2(0.0, e)) - h) / e * 0.022 * near;
    vec3 tx = abs(vLN.y) > 0.6 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), g0)), ty = cross(g0, tx);
    n = normalize(n - tx * s.x - ty * s.y);
    float gilt = mix(0.42, h, smoothstep(40.0, 12.0, far));
    c = mix(c, vec3(1.0, 0.64, 0.24), gilt); metal = gilt * 0.9; rough = mix(0.7, 0.30, gilt); c *= 0.75 + 0.35 * h;
  } else if (mat == 33) {
    float a = fbm(q * 0.35), k = abs(sin((q.x + q.y) * 2.0 + a * 14.0)); c *= 0.72 + 0.34 * pow(k, 0.35); rough = 0.12; spec = 0.05;
  } else if (mat == 34) {
    // Boards along the stage, waxed for a hundred years.
    vec2 w = vec2(vP.z / 0.14, vP.x / 2.4); float id = hash(vec2(floor(w.x), 7.0)); w.y += id * 5.0;
    float grain = texture(uNoise, vec2(vP.z * 3.0 + id, vP.x * 0.13)).r;
    c *= (0.62 + 0.62 * grain) * (0.78 + 0.40 * hash(floor(w))); float m = min(smoothstep(0.0, 0.03, fract(w.x)) * smoothstep(1.0, 0.97, fract(w.x)), smoothstep(0.0, 0.004, fract(w.y)));
    c *= mix(1.0, mix(0.35, 1.0, m), smoothstep(26.0, 6.0, far)); rough = 0.24 + 0.2 * grain; spec = 0.05;
  } else if (mat == 35) { rough = 0.05; spec = 0.045; mirror = 0.95; }
  else if (mat == 36) { rough = 0.16; spec = 0.05; soft = 0.1; c *= vec3(0.92, 0.89, 0.82); }
  else if (mat == 37) {
    // Cut glass: it throws back whatever is brightest, in points.
    vec3 k = normalize(n + 0.55 * (vec3(hash(floor(vL.xy * 60.0 + vP.xz)), hash(floor(vL.yz * 60.0 + vP.yx)), hash(floor(vL.zx * 60.0))) - 0.5));
    glow = vec3(1.0, 0.80, 0.52) * (0.05 + 1.5 * uHouse) * (0.25 + 5.0 * pow(max(dot(reflect(-v, k), normalize(vec3(0.3, -0.6, 0.6))), 0.0), 7.0)); c = vec3(0.4); rough = 0.06; spec = 0.15;
  } else if (mat == 38) { soft = 0.35; wrap = 0.28; rough = 0.42; c *= 0.94 + 0.12 * texture(uNoise, vL.xy * 5.0 + vL.z).g; }
  else if (mat == 39) {
    float a = texture(uNoise, vP.xz * 2.1).r; vec2 f = abs(fract(vP.xz * 1.6) - 0.5); float d = smoothstep(0.03, 0.015, abs(f.x + f.y - 0.36));
    c = mix(c, vec3(0.55, 0.33, 0.10), 0.55 * d * smoothstep(20.0, 6.0, far)) * (0.7 + 0.5 * a); rough = 0.95; sheen = 0.5; wrap = 0.2; spec = 0.01;
  } else if (mat == 40) {
    // Dusk painted on plaster: a pale middle, clouds round it, old varnish over everything.
    vec2 p = vP.xz - vec2(0.0, -8.2); float r = length(p) / 8.4, a = fbm(p * 0.045 + 0.2), b = fbm(p * 0.11 + 0.6);
    vec3 air = mix(vec3(0.95, 0.80, 0.52), vec3(0.24, 0.40, 0.55), smoothstep(0.05, 0.75, r));
    vec3 cloud = mix(vec3(0.62, 0.36, 0.30), vec3(1.0, 0.86, 0.66), smoothstep(0.35, 0.65, b));
    c = mix(air, cloud, smoothstep(0.42, 0.62, a + 0.12 * r)) * vec3(0.95, 0.85, 0.68) * (0.85 + 0.2 * texture(uNoise, p * 0.7).g); rough = 0.8; glow = c * 0.10 * uHouse;
  } else if (mat == 41) { metal = 1.0; rough = 0.3; }
  else if (mat == 42) { c *= 0.90 + 0.12 * fbm(q * 0.6); rough = 0.75; }
  else if (mat == 43) {
    float a = texture(uNoise, vec2(atan(vL.x, vL.z) * 2.2, vL.y * 0.9)).r; c *= 0.55 + 0.95 * a; n = normalize(n + (a - 0.5) * 0.9 * vec3(n.z, 0.0, -n.x)); sheen = 0.6; rough = 0.45; wrap = 0.2;
  } else if (mat == 45) { c *= 0.8 + 0.5 * texture(uNoise, q * 6.0).g; sheen = 1.0; wrap = 0.15; rough = 0.9; spec = 0.02; }
  else if (mat == 46 || mat == 47) {
    // Veneer: panels with thin joints, each cut from another part of the tree.
    vec3 a = abs(vLN), w3 = vL; vec2 w = a.y > a.x && a.y > a.z ? (vHalf.x > vHalf.z ? w3.zx : w3.xz) : (a.x > a.z ? (vHalf.y > vHalf.z ? w3.zy : w3.yz) : (vHalf.y > vHalf.x ? w3.xy : w3.yx));
    vec2 cell = vec2(w.x / 0.62, w.y / 2.4 + 0.5 * mod(floor(w.x / 0.62), 2.0)); float id = hash(floor(cell) + 3.0);
    float grain = texture(uNoise, vec2(w.x * 1.9 + id * 7.0, w.y * 0.11 + id)).r, fine = texture(uNoise, vec2(w.x * 9.0 + id, w.y * 0.35)).g;
    c *= (0.70 + 0.42 * grain + 0.18 * fine) * (0.86 + 0.26 * id);
    vec2 j = min(fract(cell), 1.0 - fract(cell)) * vec2(0.62, 2.4); c *= mix(1.0, smoothstep(0.0, 0.006, min(j.x, j.y)) * 0.45 + 0.55, smoothstep(24.0, 6.0, far));
    rough = 0.32 + 0.15 * fine; spec = 0.045; mirror = 0.7;
    if (mat == 47) {
      float t = (abs(vLN.x) > 0.7 ? vL.z : vL.x) / 0.06, f = abs(fract(t) - 0.5) * 2.0, k = smoothstep(22.0, 7.0, far);
      float gap = smoothstep(0.62, 0.78, f); c *= mix(0.80, 1.0 - 0.80 * gap, k); mirror *= 1.0 - gap * k;
      vec3 along = normalize(cross(vec3(0.0, 1.0, 0.0), g0) + 1e-5); n = normalize(n + along * (fract(t) - 0.5) * 0.7 * k * (1.0 - gap));
    }
  } else if (mat == 49) {
    // Flames in the maple, a thin gold ground under red varnish, and light in the depth of it.
    float g = texture(uNoise, vec2(vL.x * 1.6, vL.z * 26.0 / max(vHalf.x, 1.0))).r, f = texture(uNoise, vL.xz * vec2(38.0, 2.2)).g;
    c *= 0.62 + 0.55 * g + 0.22 * f; rough = 0.13; spec = 0.05; mirror = 0.55;
  } else if (mat == 48) { metal = 1.0; rough = 0.24 + 0.08 * texture(uNoise, vL.xz * 3.0 + vL.y * 0.02).g; }

  vec3 l = normalize(uSpot - vP), r = reflect(-v, n), h = normalize(v + l);
  float ring, nl = dot(n, l), lit = clamp((nl + wrap) / (1.0 + wrap), 0.0, 1.0), sh = dot(g0, l) > -wrap ? spot(vP, g0, ring) : 0.0;
  float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 0.02), a2 = max(rough * rough * rough * rough, 0.0004), dg = nh * nh * (a2 - 1.0) + 1.0, fr = pow(1.0 - nv, 5.0);
  float ds = min(a2 / (3.1416 * dg * dg) * 0.25 / mix(nv, 1.0, 0.4), 12.0);
  vec3 F = mix(vec3(spec), c, metal), body = c * (1.0 - 0.75 * metal);
  // The hall's own light, and what comes back from the bright stage to the faces in front of it.
  vec3 amb = mix(vec3(0.040, 0.026, 0.022), vec3(0.47, 0.375, 0.285) * (0.78 + 0.22 * n.y), uHouse);
  vec3 s = vec3(clamp(vP.x, -4.0, 4.0), 1.2, 3.2) - vP; float m = length(s); s /= m;
  amb += vec3(1.0, 0.62, 0.36) * 1.9 * (0.15 + 0.85 * max(dot(n, s) * 0.8 + 0.2, 0.0)) / (4.0 + m * m * 0.30) * (vP.z < 0.0 ? 1.0 : 0.55);
  if (vP.z > 0.0) amb += vec3(0.20, 0.13, 0.10) * (0.7 + 0.3 * n.y);
  vec3 col = body * (SPOTLIGHT * lit * sh + amb) + F * SPOTLIGHT * ds * max(nl, 0.0) * sh;
  col += around(r) * (F + (1.0 - F) * fr * (1.0 - rough)) * mirror * (1.0 - 0.6 * rough);
  col += c * sheen * pow(1.0 - nv, 2.5) * (amb * 1.4 + SPOTLIGHT * 0.22 * sh);
  col += c * soft * 0.30 * vec3(1.0, 0.42, 0.25) * SPOTLIGHT * 0.3 * sh * pow(1.0 - abs(nl), 2.0);
  for (int i = 0; i < 12; i++) {
    vec4 p = uLamps[i * 2]; if (p.w <= 0.0) continue;
    vec3 d = p.xyz - vP; float e = length(d); if (e > p.w) continue;
    float w = 1.0 - e / p.w, k = w * w / (0.55 + 0.30 * e * e) * 1.45; d /= e;
    col += uLamps[i * 2 + 1].rgb * k * (body * (max(dot(n, d), 0.0) * 0.85 + 0.15) + F * pow(max(dot(n, normalize(d + v)), 0.0), mix(160.0, 6.0, rough)) * mix(5.0, 0.3, rough));
  }
  col += glow;
  // A little haze in the air, bright where the great lamp crosses it.
  col = mix(col, vec3(0.055, 0.032, 0.024) + 0.10 * uHouse * vec3(1.0, 0.62, 0.36), 1.0 - exp(-far * 0.006));
  o = vec4(min(col, vec3(24.0)), 1.0);
}
