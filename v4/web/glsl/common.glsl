#version 300 es
precision highp float;
precision highp int;
// uHere: night, under, snow, speed. uAt: car the eye is in (6 outside), view, whistle, half-reach of the near shadow.
uniform vec4 uEye, uHere, uAt;
// See `sky.blood`: 0 the great light's way, how strong its shadows are; 1 its colour, how thick the air is; 2 light from the sky, stars;
// 3 light from the ground, aurora; 4 overhead, clouds; 5 half way up; 6 the horizon; 7 the horizon under the sun; 8 the sun's way, how much of it is up;
// 9 the moon's way, and how much; 10 the light on clouds.
uniform vec4 uSky[11];
uniform float uHour;
uniform sampler2D uNoise;
#define uTime uEye.w
#define uSun uSky[0].xyz
#define SUNLIGHT uSky[1].rgb
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// The same for whole numbers however large: no lines in the glitter.
float grain(vec2 p) { uvec2 q = uvec2(ivec2(p)) * uvec2(1597334677u, 3812015801u); uint n = (q.x ^ q.y) * 1597334677u; return float((n ^ (n >> 15)) >> 8) / 16777216.0; }
float fbm(vec2 p) { return texture(uNoise, p).r * 0.52 + texture(uNoise, p * 2.03 + 0.31).r * 0.26 + texture(uNoise, p * 4.11 + 0.17).r * 0.14 + texture(uNoise, p * 8.3 + 0.73).r * 0.08; }
// The sky without sun, clouds or stars: what far things fade into and what water shows.
vec3 sky(vec3 d) {
  float h = max(d.y, 0.0), t = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSky[8].xz + 1e-5)), w = t * t * t;
  vec3 low = mix(uSky[6].rgb, uSky[7].rgb, w), mid = mix(uSky[5].rgb, mix(uSky[5].rgb, uSky[7].rgb, 0.45), w * w);
  vec3 c = mix(low, mid, smoothstep(0.0, 0.20, h));
  c = mix(c, uSky[4].rgb, smoothstep(0.08, 0.68, h));
  float s = max(dot(d, uSky[8].xyz), 0.0), m = max(dot(d, uSky[9].xyz), 0.0);
  c += uSky[7].rgb * uSky[8].w * (0.16 * pow(s, 8.0) + 0.42 * pow(s, 70.0));
  return c + vec3(0.10, 0.14, 0.22) * uSky[9].w * (0.35 * pow(m, 10.0) + 0.9 * pow(m, 160.0));
}
// How the air between here and `p` tints what is there: thin blue first, then the colour of the horizon; thicker low down.
vec3 air(vec3 c, vec3 p) {
  vec3 d = p - uEye.xyz; float far = length(d); d /= far;
  float dy = clamp((p.y - uEye.y) / 170.0, -6.0, 6.0), low = exp(-max(uEye.y, 0.0) / 170.0);
  float thick = low * (abs(dy) < 0.01 ? 1.0 : (1.0 - exp(-dy)) / dy);
  float deep = uSky[1].w * max(far - 25.0, 0.0) * thick;
  vec3 k = exp(-min(deep, 3.2) * vec3(0.80, 1.0, 1.30));
  vec3 a = sky(normalize(vec3(d.x, clamp(d.y, 0.015, 0.12), d.z)));
  // Not as bright as the sky itself, or the hills would not stand out before it.
  return c * k + a * vec3(0.80, 0.84, 0.92) * (1.0 - k);
}
