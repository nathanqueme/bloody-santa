#version 300 es
precision highp float;
precision highp int;
uniform vec3 uEye, uSun;
uniform float uTime, uMood;
uniform sampler2D uNoise;
const float SEA = -11.0;
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// Four octaves in one fetch each, from a tiling texture whose channels hold different noises.
float fbm(vec2 p) {
  return texture(uNoise, p).r * 0.52 + texture(uNoise, p * 2.03 + 0.31).r * 0.26 + texture(uNoise, p * 4.11 + 0.17).r * 0.14 + texture(uNoise, p * 8.3 + 0.73).r * 0.08;
}
// One value per world, blended while crossing from one to the next.
vec3 pick(vec3 a, vec3 b, vec3 c, vec3 d) { return mix(mix(mix(a, b, clamp(uMood, 0.0, 1.0)), c, clamp(uMood - 1.0, 0.0, 1.0)), d, clamp(uMood - 2.0, 0.0, 1.0)); }
vec3 sunHue() { return pick(vec3(1.95, 1.56, 1.22), vec3(2.05, 1.92, 1.72), vec3(2.15, 1.25, 0.80), vec3(0.42, 0.55, 0.95)); }
vec3 cloudLow() { return pick(vec3(0.30, 0.44, 0.84), vec3(0.36, 0.56, 0.95), vec3(0.50, 0.27, 0.66), vec3(0.030, 0.050, 0.150)); }
vec3 cloudTop() { return pick(vec3(1.28, 1.13, 1.07), vec3(1.30, 1.27, 1.24), vec3(1.42, 0.92, 0.88), vec3(0.20, 0.28, 0.52)); }
vec3 sky(vec3 d) {
  float h = max(d.y, 0.0);
  vec3 c = mix(pick(vec3(1.06, 0.89, 0.86), vec3(0.74, 0.92, 1.10), vec3(1.30, 0.66, 0.52), vec3(0.12, 0.17, 0.38)), pick(vec3(0.30, 0.58, 1.00), vec3(0.20, 0.54, 1.05), vec3(0.88, 0.42, 0.74), vec3(0.035, 0.065, 0.20)), smoothstep(0.0, 0.24, h));
  c = mix(c, pick(vec3(0.07, 0.24, 0.66), vec3(0.04, 0.20, 0.72), vec3(0.24, 0.15, 0.58), vec3(0.008, 0.016, 0.07)), smoothstep(0.12, 0.85, h));
  float s = max(dot(d, uSun), 0.0);
  c += sunHue() * vec3(0.51, 0.35, 0.23) * (0.34 * pow(s, 5.0) + 0.5 * pow(s, 60.0));
  return c;
}
// Cauliflower tops: channel b holds inverted cell distances, already in three octaves.
float puff(vec2 p) {
  p += uTime * 0.25;
  float a = texture(uNoise, p * 0.0052).r, b = texture(uNoise, p * 0.0115 + 0.37).b;
  return clamp(smoothstep(0.22, 0.80, a) * 0.60 + b * 0.62 - 0.16, 0.0, 1.0);
}
const float TALL = 7.0;
// The cloud sea seen along `d` from the eye: a short march over a field of heights.
vec3 sea(vec3 d) {
  float dy = max(-d.y, 0.004), t0 = max((uEye.y - SEA - TALL * 0.55) / dy, 0.0), t1 = (uEye.y - SEA + TALL * 0.45) / dy;
  vec3 haze = sky(normalize(vec3(d.x, 0.015, d.z)));
  if (t0 > 900.0) return haze;
  float span = min(t1 - t0, 130.0), t = t0, dt = span / 16.0, h = 0.0;
  t += dt * (hash(gl_FragCoord.xy) - 0.5);
  vec3 p = uEye + d * t;
  for (int i = 0; i < 16; i++) {
    p = uEye + d * t; h = SEA + TALL * (puff(p.xz) - 0.45);
    if (p.y < h) { t -= dt * clamp((h - p.y) / (h - p.y + dt * dy + 0.4), 0.0, 1.0); p = uEye + d * t; break; }
    t += dt;
  }
  float k = puff(p.xz), fine = texture(uNoise, p.xz * 0.045 + uTime * 0.002).b;
  float lit = clamp(0.52 + (k - puff(p.xz + uSun.xz * 5.5)) * 2.1 + (fine - 0.5) * 0.30, 0.0, 1.0);
  vec3 c = mix(cloudLow(), cloudTop(), lit) * mix(0.70, 1.06, smoothstep(0.05, 0.75, k));
  return mix(c, haze, 1.0 - exp(-t * 0.0040));
}
vec3 back(vec3 d) { return d.y < 0.0 ? sea(d) : sky(d); }
