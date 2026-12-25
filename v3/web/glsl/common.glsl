#version 300 es
precision highp float;
precision highp int;
uniform vec3 uEye, uSpot;
uniform float uTime;
// The house lights, 1 up, 0 down.
uniform float uHouse;
uniform sampler2D uNoise;
const vec3 SPOTLIGHT = vec3(1.85, 1.62, 1.32);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float fbm(vec2 p) {
  return texture(uNoise, p).r * 0.52 + texture(uNoise, p * 2.03 + 0.31).r * 0.26 + texture(uNoise, p * 4.11 + 0.17).r * 0.14 + texture(uNoise, p * 8.3 + 0.73).r * 0.08;
}
// What a polished thing sees in direction `d`: the lit stage before it, rows of small lamps, and the dark.
vec3 around(vec3 d) {
  vec3 c = mix(vec3(0.020, 0.012, 0.012), vec3(0.34, 0.21, 0.11), uHouse);
  c += vec3(0.50, 0.29, 0.14) * smoothstep(0.1, 0.95, d.z) * smoothstep(0.75, 0.0, abs(d.y - 0.15));
  c += vec3(0.30, 0.20, 0.11) * smoothstep(-0.05, -0.6, d.y);
  // Three balconies of lamps.
  float a = atan(d.x, d.z) * 9.0, e = d.y / max(length(d.xz), 1e-3);
  for (int i = 0; i < 3; i++) { vec2 q = vec2(fract(a) - 0.5, (e - 0.30 - 0.30 * float(i)) * 9.0); c += vec3(1.0, 0.62, 0.28) * smoothstep(0.26, 0.05, length(q)) * smoothstep(0.35, -0.2, d.z) * (0.25 + 1.6 * uHouse); }
  return c;
}
