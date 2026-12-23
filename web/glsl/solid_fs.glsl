in vec3 vP, vN, vL, vLN;
flat in vec4 vHue;
flat in vec3 vHalf;
uniform mat4 uLight;
uniform highp sampler2DShadow uShadow;
uniform float uRed;
out vec4 o;
float shade(vec3 p, vec3 n) {
  vec4 q = uLight * vec4(p + n * 0.05, 1.0);
  vec3 c = q.xyz * 0.5 + 0.5;
  if (any(lessThan(c, vec3(0.002))) || any(greaterThan(c, vec3(0.998)))) return 1.0;
  float a = hash(gl_FragCoord.xy) * 6.283, s = 0.0;
  mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
  const vec2 K[6] = vec2[6](vec2(0.1, 0.2), vec2(-0.7, 0.3), vec2(0.6, -0.6), vec2(0.3, 0.9), vec2(-0.4, -0.8), vec2(0.95, 0.2));
  for (int i = 0; i < 6; i++) s += texture(uShadow, vec3(c.xy + r * K[i] * 0.00095, c.z - 0.0007));
  return s / 6.0;
}
// The two coordinates that lie in the face.
vec2 face(vec3 l, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? l.xz : a.x > a.z ? l.zy : l.xy; }
void main() {
  int mat = int(vHue.w + 0.5);
  vec3 n = normalize(vN), v = normalize(uEye - vP), c = vHue.rgb, glow = vec3(0.0);
  vec2 q = face(vL, vLN);
  float rough = 0.75, sheen = 0.0, soft = 0.0, spec = 0.04, wrap = 0.0;
  if (mat == 1) {
    float a = fbm(vP.xz * 0.11), b = texture(uNoise, vP.xz * 0.9).r;
    vec2 e = vec2(texture(uNoise, vP.xz * 0.23 + 0.02).r - texture(uNoise, vP.xz * 0.23 - 0.02).r, texture(uNoise, vP.xz * 0.23 + vec2(0.02, -0.02)).r - texture(uNoise, vP.xz * 0.23 + vec2(-0.02, 0.02)).r);
    n = normalize(n + vec3(e.x, 0.0, e.y) * 0.55);
    c *= 0.90 + 0.10 * a + 0.05 * b;
    float g = hash(floor(vP.xz * 70.0));
    glow += vec3(1.0, 0.95, 0.9) * step(0.9965, g) * pow(max(dot(reflect(-v, n), uSun), 0.0), 3.0) * 1.6;
    wrap = 0.35; soft = 0.35;
  } else if (mat == 2) {
    vec2 w = vHalf.z > vHalf.x ? vL.xz : vL.zx;
    if (abs(vLN.y) < 0.5) w = vec2(vL.y * 1.6, vHalf.z > vHalf.x ? vL.z : vL.x);
    float plank = floor(w.x / 0.46), at = fract(w.x / 0.46), id = hash(vec2(plank, 3.0));
    float along = w.y / 2.6 + id * 4.0, cell = floor(along);
    float grain = texture(uNoise, vec2(w.x * 1.7 + id, w.y * 0.09)).r;
    c *= mix(0.62, 1.30, grain) * (0.80 + 0.38 * hash(vec2(plank, cell)));
    float seam = min(smoothstep(0.0, 0.035, at) * smoothstep(1.0, 0.965, at), smoothstep(0.0, 0.008, fract(along)));
    c *= mix(0.22, 1.0, seam);
    rough = 0.55;
  } else if (mat == 3) {
    // A house front: siding, corner boards, windows with someone still up.
    c *= 0.82 + 0.18 * smoothstep(0.0, 0.2, fract(vL.y * 3.4));
    vec2 g = vec2(q.x / 2.1, (q.y - vHalf.y + 0.1) / 2.6);
    vec2 id = floor(g + vec2(0.5, 0.0)), f = fract(g + vec2(0.5, 0.0)) - 0.5;
    f *= vec2(2.1, 2.6);
    vec2 a = abs(f + vec2(0.0, 0.05));
    float wide = abs(vLN.x) > 0.5 ? vHalf.z : vHalf.x;
    if (abs(vLN.y) < 0.5 && abs(id.x * 2.1) < wide - 0.8) {
      if (a.x < 0.62 && a.y < 0.82) c = vec3(0.80, 0.78, 0.74);
      if (a.x < 0.50 && a.y < 0.70) {
        float bars = min(smoothstep(0.02, 0.035, a.x), smoothstep(0.02, 0.035, abs(f.y + 0.05)));
        float on = step(0.22, hash(id + floor(vHalf.xz * 7.0)));
        c = mix(vec3(0.75), vec3(0.03, 0.04, 0.07), bars);
        glow += bars * on * vec3(2.2, 1.0, 0.32) * (0.65 + 0.5 * hash(id + 9.0)) * (1.0 - 0.5 * a.y);
      }
    }
  } else if (mat == 4) {
    float a = atan(vL.z, vL.x) / 6.2831853;
    float s = vHalf.x > vHalf.y * 1.4 ? vL.x * 1.3 + (vL.y + vL.z) * 0.6 : vL.y * 1.35 + a;
    float k = abs(fract(s) - 0.5) * 2.0, w = fwidth(s) * 2.0;
    c = mix(vec3(0.72, 0.02, 0.03), vec3(0.95), smoothstep(0.5 - w, 0.5 + w, k));
    rough = 0.18; spec = 0.05; sheen = 0.25;
  } else if (mat == 5) {
    glow = c * 3.2 * (0.72 + 0.28 * sin(uTime * 3.0 + dot(vP, vec3(2.1, 1.0, 1.7)) * 1.4)); c *= 0.4;
  } else if (mat == 6) {
    vec2 b = q / vec2(0.44, 0.19); b.x += 0.5 * mod(floor(b.y), 2.0);
    vec2 f = fract(b); float m = min(smoothstep(0.0, 0.06, f.x) * smoothstep(1.0, 0.94, f.x), smoothstep(0.0, 0.13, f.y) * smoothstep(1.0, 0.87, f.y));
    c = mix(vec3(0.50, 0.46, 0.43), c * (0.65 + 0.75 * hash(floor(b))), m);
  } else if (mat == 7) {
    if (vHalf.y < 0.02) {
      // A stain: a blot with fingers, thinner at the rim.
      vec2 d = vL.xz / vHalf.xz; float r = length(d);
      float edge = 0.60 + 0.62 * (texture(uNoise, normalize(d + 1e-4) * 0.085 + vHalf.xz * 3.7).r - 0.40) + 0.10 * texture(uNoise, vP.xz * 1.9).g;
      if (r > edge) discard;
      c = mix(vec3(0.16, 0.0, 0.003), vec3(0.46, 0.0, 0.006), smoothstep(edge * 0.3, edge, r));
    }
    rough = 0.10; spec = 0.05;
  } else if (mat == 8) {
    c *= 0.86 + 0.28 * texture(uNoise, vL.xy * 2.3 + vL.z * 1.7).g; sheen = 0.55; soft = 0.15; wrap = 0.2; rough = 0.95;
  } else if (mat == 9) {
    float k = min(vHalf.x, vHalf.z) * 0.17;
    vec2 a = abs(vL.xz);
    if (min(a.x, a.y) < k && (abs(vLN.y) > 0.5 || (abs(vLN.x) > 0.5 ? a.y : a.x) < k)) { c = vec3(1.0, 0.63, 0.17); rough = 0.25; }
    else { vec2 s = fract(q * 1.7) - 0.5; if (length(s) < 0.13) c = mix(c, vec3(1.0), 0.75); rough = 0.4; }
  } else if (mat == 10) { rough = 0.08; spec = 0.08; soft = 0.8; glow = c * 0.16; }
  else if (mat == 11) { c *= 0.6 + 0.9 * texture(uNoise, vL.xz * 1.5 + vL.y).g; c = mix(c, vec3(0.90, 0.94, 1.0), smoothstep(0.42, 0.62, texture(uNoise, vP.xz * 0.6 + 0.2).r + 0.25 * n.y)); }
  else if (mat == 12) { rough = 0.22; spec = 0.6; }
  else rough = 0.42;

  float nl = dot(n, uSun), lit = clamp((nl + wrap) / (1.0 + wrap), 0.0, 1.0);
  float sh = nl > -wrap ? shade(vP, normalize(vN)) : 0.0;
  vec3 h = normalize(v + uSun);
  float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 0.02), a2 = max(rough * rough * rough * rough, 0.0004);
  float dg = nh * nh * (a2 - 1.0) + 1.0, fr = pow(1.0 - nv, 5.0);
  float ds = min(a2 / (3.1416 * dg * dg) * 0.25 / mix(nv, 1.0, 0.4), 12.0);
  vec3 F = (mat == 12 ? c : vec3(spec));
  vec3 sun = sunHue(), up = pick(vec3(0.34, 0.50, 0.86), vec3(0.36, 0.54, 0.90), vec3(0.52, 0.38, 0.72), vec3(0.13, 0.19, 0.42)), low = pick(vec3(0.50, 0.44, 0.48), vec3(0.46, 0.50, 0.58), vec3(0.58, 0.36, 0.44), vec3(0.09, 0.10, 0.20));
  vec3 amb = mix(low, up, n.y * 0.5 + 0.5) * 0.72;
  float under = clamp(0.55 + 0.45 * (vP.y - (SEA + 3.0)) / 8.0, 0.55, 1.0);
  vec3 r = reflect(-v, n);
  vec3 col = c * (mat == 12 ? 0.35 : 1.0) * (sun * lit * sh + amb * under);
  col += F * sun * ds * max(nl, 0.0) * sh;
  col += sky(normalize(vec3(r.x, abs(r.y) * 0.8 + 0.05, r.z))) * (F + (1.0 - F) * fr * (1.0 - rough)) * 0.75;
  col += c * sheen * pow(1.0 - nv, 2.5) * (amb + sun * 0.25 * sh);
  col += c * soft * 0.35 * vec3(0.75, 0.62, 0.95) * pow(max(dot(-v, uSun), 0.0), 2.0);
  col += glow;
  // Down into the cloud, and away into the morning.
  vec3 d = -v; float far = length(uEye - vP);
  float sink = smoothstep(SEA + 5.5, SEA + 0.2, vP.y + 1.6 * fbm(vP.xz * 0.03 + uTime * 0.002));
  vec3 mist = sink > 0.0 ? mix(mix(cloudLow(), cloudTop(), 0.6), sea(normalize(vec3(d.x, min(d.y, -0.02), d.z))), 0.6) : vec3(0.0);
  col = mix(col, mist, sink);
  col = mix(col, sky(normalize(vec3(d.x, max(d.y, 0.02), d.z))), 1.0 - exp(-max(far - 30.0, 0.0) * 0.0055));
  o = vec4(min(col, vec3(24.0)), 1.0);
}
