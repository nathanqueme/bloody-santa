#version 300 es
precision highp float;
precision highp int;
uniform vec3 uEye, uSun;
uniform float uTime;
uniform sampler2D uNoise;
const vec3 SUNLIGHT = vec3(2.85, 1.46, 0.66);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// The same for whole numbers however large: no lines in the glitter.
float grain(vec2 p) { uvec2 q = uvec2(ivec2(p)) * uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y) * 1597334677u; return float((n ^ (n >> 15)) >> 8) / 16777216.0; }
float fbm(vec2 p) {
  return texture(uNoise, p).r * 0.52 + texture(uNoise, p * 2.03 + 0.31).r * 0.26 + texture(uNoise, p * 4.11 + 0.17).r * 0.14 + texture(uNoise, p * 8.3 + 0.73).r * 0.08;
}
// Violet overhead, rose along the horizon, and gold where the sun goes down.
vec3 sky(vec3 d) {
  float h = max(d.y, 0.0), t = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz)), w = t * t * t;
  vec3 low = mix(vec3(0.60, 0.40, 0.62), vec3(1.75, 0.74, 0.28), w);
  vec3 mid = mix(vec3(0.34, 0.31, 0.62), vec3(1.05, 0.50, 0.46), w);
  vec3 top = mix(vec3(0.075, 0.115, 0.34), vec3(0.17, 0.19, 0.46), t);
  vec3 c = mix(low, mid, smoothstep(0.0, 0.17, h));
  c = mix(c, top, smoothstep(0.08, 0.62, h));
  float s = max(dot(d, uSun), 0.0);
  return c + vec3(1.0, 0.48, 0.17) * (0.34 * pow(s, 9.0) + 0.75 * pow(s, 90.0));
}
// The piste's middle, as `land.blood` draws it.
float piste(float z) {
  float k = smoothstep(10.0, 90.0, z) * (1.0 - smoothstep(340.0, 425.0, z));
  return k * (24.0 * sin(z * 0.0165) + 9.0 * sin(z * 0.037 + 1.0));
}
