in vec3 vP, vN, vL, vLN;
in float vTag;
flat in vec4 vHue;
flat in vec3 vHalf;
uniform mat4 uLight;
uniform highp sampler2DShadow uShadow;
uniform sampler2D uTV;
// Lamps: place and reach, then colour. Rooms: middle and cosine, then half and sine.
uniform vec4 uLamps[16], uRooms[6];
// 1 while the television studio is being drawn.
uniform float uStage;
out vec4 o;
float shade(vec3 p, vec3 n, float far) {
  vec4 q = uLight * vec4(p + n * 0.06, 1.0);
  vec3 c = q.xyz * 0.5 + 0.5;
  if (any(lessThan(c, vec3(0.002))) || any(greaterThan(c, vec3(0.998)))) return 1.0;
  float a = hash(gl_FragCoord.xy) * 6.283, s = 0.0;
  mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
  const vec2 K[6] = vec2[6](vec2(0.1, 0.2), vec2(-0.7, 0.3), vec2(0.6, -0.6), vec2(0.3, 0.9), vec2(-0.4, -0.8), vec2(0.95, 0.2));
  for (int i = 0; i < 6; i++) s += texture(uShadow, vec3(c.xy + r * K[i] * 0.0010, c.z - 0.0006));
  vec2 e = abs(c.xy * 2.0 - 1.0);
  return mix(s / 6.0, 1.0, smoothstep(0.82, 1.0, max(e.x, e.y)));
}
// Deep inside a house, 1; out in the weather, 0.
float indoors(vec3 p) {
  float k = 0.0;
  for (int i = 0; i < 3; i++) {
    vec4 a = uRooms[i * 2], b = uRooms[i * 2 + 1]; vec3 d = p - a.xyz;
    vec3 l = abs(vec3(d.x * a.w - d.z * b.w, d.y, d.x * b.w + d.z * a.w)) - b.xyz;
    k = max(k, smoothstep(0.02, -0.04, max(l.x, max(l.y, l.z))));
  }
  return k;
}
vec2 face(vec3 l, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? l.xz : a.x > a.z ? l.zy : l.xy; }
vec2 slopeOf(vec2 p, float k) { return vec2(texture(uNoise, p + vec2(k, 0.0)).r - texture(uNoise, p - vec2(k, 0.0)).r, texture(uNoise, p + vec2(0.0, k)).r - texture(uNoise, p - vec2(0.0, k)).r); }
void main() {
  int mat = int(vHue.w + 0.5);
  vec3 n = normalize(vN), v = normalize(uEye - vP), c = vHue.rgb, glow = vec3(0.0), glint = vec3(0.0);
  float far = length(uEye - vP);
  vec2 q = face(vL, vLN);
  float rough = 0.75, sheen = 0.0, soft = 0.0, spec = 0.04, wrap = 0.0;
  if (mat == 1 || mat == 20) {
    float a = fbm(vP.xz * 0.021), b = texture(uNoise, vP.xz * 0.9).r, near = smoothstep(70.0, 12.0, far);
    n = normalize(n + vec3(slopeOf(vP.xz * 0.23, 0.02), 0.0).xzy * 0.55 * near);
    c *= 0.90 + 0.10 * a + 0.05 * b;
    if (mat == 20) {
      float groomed = clamp(vTag - 1.0, 0.0, 1.0), trod = clamp((1.0 - vTag) * 1.4, 0.0, 1.0);
      // Drifts, in the fields and on the slopes nobody grooms.
      n = normalize(n + vec3(slopeOf(vP.xz * 0.017, 0.012), 0.0).xzy * 0.60 * (1.0 - groomed) * smoothstep(900.0, 60.0, far));
      float ribs = sin((vP.x - piste(vP.z)) * 21.0);
      float seen = groomed * smoothstep(42.0, 8.0, far);
      c *= 1.0 + 0.055 * ribs * seen; n = normalize(n + vec3(0.13 * cos((vP.x - piste(vP.z)) * 21.0) * seen, 0.0, 0.0));
      c = mix(c, vec3(0.60, 0.53, 0.50) * (0.72 + 0.5 * b), trod * 0.75);
      // High and steep: rock through the snow, in ledges.
      float high = smoothstep(26.0, 90.0, abs(vP.x - piste(vP.z)) - 60.0);
      vec3 big = vec3(slopeOf(vP.xz * 0.0031, 0.004), 0.0).xzy * 1.5 + vec3(slopeOf(vP.xz * 0.011, 0.006), 0.0).xzy * 0.9;
      n = normalize(n + big * high);
      float ledge = 0.5 + 0.5 * sin(vP.y * 0.21 + 9.0 * a);
      float rock = smoothstep(0.80, 0.62, n.y + 0.22 * (a - 0.5) + 0.06 * ledge) * high;
      c = mix(c, mix(vec3(0.15, 0.12, 0.14), vec3(0.30, 0.24, 0.25), b * 0.6 + 0.4 * ledge), rock);
      // Woods too far away to be trees.
      float line = smoothstep(150.0, 60.0, vP.y + 60.0 * (a - 0.5)) * smoothstep(0.55, 0.75, n.y) * smoothstep(0.40, 0.52, fbm(vP.xz * 0.0045 + 0.4));
      float woods = line * high * smoothstep(200.0, 330.0, max(abs(vP.x) + 60.0, vP.z - 560.0));
      c = mix(c, vec3(0.045, 0.075, 0.075) + 0.24 * smoothstep(0.55, 0.85, texture(uNoise, vP.xz * 0.045).b), woods * 0.92);
      soft = 0.25 * (1.0 - rock);
    } else soft = 0.35;
    float g = grain(floor(vP.xz * 60.0));
    glint = vec3(1.0, 0.72, 0.45) * step(0.9962, g) * pow(max(dot(reflect(-v, n), uSun), 0.0), 3.0) * 2.6 * near;
    wrap = 0.30;
  } else if (mat == 2) {
    vec2 w = vHalf.z > vHalf.x ? vL.xz : vL.zx;
    if (abs(vLN.y) < 0.5) w = vec2(vL.y * 1.6, vHalf.z > vHalf.x ? vL.z : vL.x);
    float plank = floor(w.x / 0.34), at = fract(w.x / 0.34), id = hash(vec2(plank, 3.0));
    float along = w.y / 2.6 + id * 4.0, cell = floor(along);
    float grain = texture(uNoise, vec2(w.x * 1.7 + id, w.y * 0.09)).r;
    c *= mix(0.62, 1.30, grain) * (0.80 + 0.38 * hash(vec2(plank, cell)));
    float seam = min(smoothstep(0.0, 0.045, at) * smoothstep(1.0, 0.955, at), smoothstep(0.0, 0.008, fract(along)));
    c *= mix(mix(0.25, 1.0, seam), 0.93, smoothstep(20.0, 90.0, far));
    rough = 0.6;
  } else if (mat == 4) {
    float s = vHalf.x > vHalf.y * 1.4 ? vL.x * 1.3 + (vL.y + vL.z) * 0.6 : vL.y * 1.35 + atan(vL.z, vL.x) / 6.2831853;
    float k = abs(fract(s) - 0.5) * 2.0, w = fwidth(s) * 2.0;
    c = mix(vec3(0.72, 0.02, 0.03), vec3(0.95), smoothstep(0.5 - w, 0.5 + w, k)); rough = 0.25;
  } else if (mat == 5) {
    glow = c * 3.0 * (0.88 + 0.12 * sin(uTime * 2.0 + dot(floor(vP * 2.0), vec3(2.1, 1.0, 1.7)))); c *= 0.4;
  } else if (mat == 6) {
    vec2 b = q / vec2(0.30, 0.105); b.x += 0.5 * mod(floor(b.y), 2.0);
    vec2 f = fract(b), id = floor(b); float m = min(smoothstep(0.0, 0.06, f.x) * smoothstep(1.0, 0.94, f.x), smoothstep(0.0, 0.13, f.y) * smoothstep(1.0, 0.87, f.y));
    float blur = smoothstep(14.0, 60.0, far);
    vec3 one = c * (0.62 + 0.80 * hash(id)) * (0.85 + 0.3 * texture(uNoise, q * 0.5).r);
    c = mix(mix(vec3(0.52, 0.45, 0.39), one, m), c * 1.06, blur); rough = 0.85;
  } else if (mat == 8) {
    c *= 0.86 + 0.28 * texture(uNoise, vL.xy * 2.3 + vL.z * 1.7).g; sheen = 0.45; soft = 0.12; wrap = 0.2; rough = 0.95;
  } else if (mat == 9) {
    float k = min(vHalf.x, vHalf.z) * 0.17; vec2 a = abs(vL.xz);
    if (min(a.x, a.y) < k && (abs(vLN.y) > 0.5 || (abs(vLN.x) > 0.5 ? a.y : a.x) < k)) { c = vec3(1.0, 0.63, 0.17); rough = 0.25; } else rough = 0.4;
  } else if (mat == 10) { rough = 0.08; spec = 0.08; soft = 0.8; glow = c * 0.05; }
  else if (mat == 11) {
    // Dark needles, with the snow lying where it can.
    float t = texture(uNoise, vP.xz * 0.6 + vP.y * 0.13).r;
    c *= 0.6 + 0.9 * texture(uNoise, vL.xz * 1.5 + vL.y * 2.0).g;
    c = mix(c, vec3(0.90, 0.92, 1.0), smoothstep(0.60, 0.86, t * 0.62 + 0.62 * n.y) * 0.95); wrap = 0.25; soft = 0.10; rough = 0.9;
  } else if (mat == 12) { rough = 0.22; spec = 0.6; }
  else if (mat == 21) {
    // Water: two copies of the same ripples carried downstream, each fading as the other comes in.
    vec2 way = normalize(vLN.xz), p = vP.xz; float edge = clamp(vTag - 1.0, 0.0, 1.0);
    vec3 g = normalize(cross(dFdx(vP), dFdy(vP))); if (g.y < 0.0) g = -g;
    float steep = smoothstep(0.02, 0.26, 1.0 - g.y) + smoothstep(0.035, 0.24, length(g.xz)), run = mix(1.5, 5.0, clamp(steep, 0.0, 1.0));
    float a = fract(uTime * 0.45), b = fract(uTime * 0.45 + 0.5), k = abs(a - 0.5) * 2.0;
    vec2 pa = p - way * a * run * 2.0, pb = p - way * b * run * 2.0 + 7.3;
    vec2 s = mix(slopeOf(pa * 0.11, 0.010) + slopeOf(pa * 0.33, 0.012), slopeOf(pb * 0.11, 0.010) + slopeOf(pb * 0.33, 0.012), k);
    float f = mix(texture(uNoise, pa * 0.16).b * 0.6 + texture(uNoise, pa * 0.55).b * 0.4, texture(uNoise, pb * 0.16).b * 0.6 + texture(uNoise, pb * 0.55).b * 0.4, k);
    n = normalize(g + vec3(s.x, 0.0, s.y) * mix(0.9, 1.6, clamp(steep, 0.0, 1.0)) * smoothstep(700.0, 20.0, far));
    c = mix(vec3(0.020, 0.125, 0.190), vec3(0.09, 0.29, 0.34), smoothstep(0.30, 0.95, edge));
    float foam = smoothstep(0.80 - 0.34 * clamp(steep, 0.0, 1.0), 0.98 - 0.30 * clamp(steep, 0.0, 1.0), f + 0.32 * smoothstep(0.55, 1.0, edge));
    c = mix(c, vec3(0.80, 0.84, 0.92), foam * smoothstep(500.0, 60.0, far)); rough = mix(0.10, 0.8, foam); spec = 0.03;
  } else if (mat == 22) {
    // Straw: long fibres that hang down whatever they cover.
    vec2 w = abs(vLN.y) > 0.75 && vHalf.y < 0.3 ? vL.zx : vec2(atan(vL.z, vL.x) * max(vHalf.x, 0.3), vL.y);
    float a = texture(uNoise, w * vec2(2.6, 0.16)).r, b = texture(uNoise, w * vec2(6.5, 0.42) + 0.3).g;
    c *= 0.42 + 0.72 * a + 0.38 * b; n = normalize(n + (b - 0.5) * 0.7 * vec3(vN.z, 0.0, -vN.x)); sheen = 0.35; wrap = 0.25; soft = 0.35; rough = 0.8;
  } else if (mat == 23) {
    // Light behind a curtain, from outside and afar. Near by, nothing is in the way.
    if (hash(gl_FragCoord.xy) > smoothstep(13.0, 24.0, far)) discard;
    vec2 a = vL.xy / vHalf.xy; glow = c * (1.35 + 0.35 * hash(floor(vP.xz * 0.3))) * (0.72 + 0.28 * a.y) * mix(1.0, 0.55, smoothstep(0.45, 0.95, abs(a.x))); c = vec3(0.02);
  } else if (mat == 24) {
    vec2 uv = vL.xy / vHalf.xy * 0.5 + 0.5;
    vec3 t = min(texture(uTV, uv).rgb, vec3(3.0)); glow = t * 1.25 * (0.94 + 0.06 * sin(uv.y * 720.0)) * (0.80 + 0.20 * smoothstep(0.0, 0.03, min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y)))); c = vec3(0.01); rough = 0.2;
  } else if (mat == 25) {
    vec2 b = q / vec2(0.62, 0.36); b.x += 0.5 * mod(floor(b.y), 2.0) + 0.15 * sin(floor(b.y) * 7.0); vec2 f = fract(b), id = floor(b);
    float m = min(smoothstep(0.0, 0.05, f.x) * smoothstep(1.0, 0.95, f.x), smoothstep(0.0, 0.08, f.y) * smoothstep(1.0, 0.92, f.y));
    c *= mix(0.62, 0.80 + 0.36 * hash(id), max(m, smoothstep(20.0, 80.0, far))) * (0.75 + 0.5 * texture(uNoise, q * 0.7).r); rough = 0.9;
  } else if (mat == 26) { rough = 0.12; spec = 0.06; }
  else if (mat == 27) { rough = 0.6; }
  else rough = 0.45;

  vec3 r = reflect(-v, n);
  if (uStage > 0.5) {
    float up = 0.55 + 0.45 * n.y, key = max(dot(n, normalize(vec3(0.4, 0.8, 0.5))), 0.0);
    float pool = smoothstep(5.0, 3.2, max(abs(vP.x), abs(vP.z)));
    o = vec4(c * (0.26 * up + key * 0.62) * mix(vec3(0.34, 0.38, 0.60), vec3(1.55, 1.48, 1.36), pool) + glow, 1.0); return;
  }
  float room = indoors(vP - n * 0.0 + normalize(vN) * 0.03);
  // The top of a roof is under the sky, whatever is below it.
  if ((mat == 1 || mat == 22) && vN.y > -0.2) room = 0.0;
  float nl = dot(n, uSun), lit = clamp((nl + wrap) / (1.0 + wrap), 0.0, 1.0);
  float sh = nl > -wrap ? shade(vP, normalize(vN), far) : 0.0;
  vec3 h = normalize(v + uSun);
  float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 0.02), a2 = max(rough * rough * rough * rough, 0.0004);
  float dg = nh * nh * (a2 - 1.0) + 1.0, fr = pow(1.0 - nv, 5.0);
  float ds = min(a2 / (3.1416 * dg * dg) * 0.25 / mix(nv, 1.0, 0.4), 12.0);
  vec3 F = (mat == 12 ? c : vec3(spec));
  vec3 amb = mix(vec3(0.46, 0.33, 0.40), mix(vec3(0.33, 0.36, 0.72), vec3(0.62, 0.42, 0.50), clamp(dot(n.xz, uSun.xz) * 0.8 + 0.25, 0.0, 1.0)), n.y * 0.5 + 0.5) * 0.80;
  amb = mix(amb, vec3(0.130, 0.100, 0.095) * (0.8 + 0.2 * n.y), room);
  vec3 body = c * (mat == 12 ? 0.35 : 1.0);
  vec3 col = body * (SUNLIGHT * lit * sh + amb);
  col += F * SUNLIGHT * ds * max(nl, 0.0) * sh * (mat == 21 ? 0.5 : 1.0);
  vec3 seen = mix(mat == 21 ? sky(normalize(vec3(r.x, abs(r.y) + 0.22, r.z))) * vec3(0.62, 0.86, 1.20) : sky(normalize(vec3(r.x, abs(r.y) * 0.9 + 0.03, r.z))), vec3(0.16, 0.10, 0.07), room);
  col += seen * (F + (1.0 - F) * fr * (1.0 - rough)) * (mat == 21 ? 0.95 : 0.7);
  col += c * sheen * pow(1.0 - nv, 2.5) * (amb + SUNLIGHT * 0.25 * sh);
  col += c * soft * 0.42 * vec3(1.0, 0.55, 0.36) * pow(max(dot(-v, uSun), 0.0), 2.0) * (1.0 - room);
  // Lamps, fires and the television. A wall keeps most of their light on its own side.
  for (int i = 0; i < 8; i++) {
    vec4 l = uLamps[i * 2]; if (l.w <= 0.0) continue;
    vec3 d = l.xyz - vP; float m = length(d); if (m > l.w) continue;
    float w = 1.0 - m / l.w, k = w * w / (0.55 + 0.30 * m * m) * 1.45;
    float side = abs(indoors(l.xyz) - room) > 0.5 ? 0.0 : 1.0;
    d /= m; vec3 hl = normalize(d + v);
    col += uLamps[i * 2 + 1].rgb * k * side * (body * (max(dot(n, d), 0.0) * 0.85 + 0.15) + F * pow(max(dot(n, hl), 0.0), mix(160.0, 6.0, rough)) * mix(5.0, 0.3, rough));
  }
  col += glow + glint * sh;
  // Evening air: rose and gold, thicker in the valley.
  vec3 d = -v; float thick = 0.00062 * (1.0 + 0.9 * smoothstep(90.0, -10.0, vP.y));
  float fog = (1.0 - exp(-max(far - 40.0, 0.0) * thick)) * (1.0 - room);
  vec3 air = sky(normalize(vec3(d.x, clamp(d.y, 0.02, 0.16), d.z)));
  col = mix(col, air * vec3(0.82, 0.82, 0.92), min(fog, 0.93));
  o = vec4(min(col, vec3(24.0)), 1.0);
}
