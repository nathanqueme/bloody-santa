in vec2 vUV;
uniform vec3 uRight, uUp, uFwd;
uniform vec2 uLens;
out vec4 o;
// A range of mountains drawn on the sky, beyond anything built: how high it stands in direction `a`.
float ridge(float a, float k) { return texture(uNoise, vec2(a * k, k * 0.37)).r * 0.60 + texture(uNoise, vec2(a * k * 3.1, k * 0.71)).r * 0.27 + texture(uNoise, vec2(a * k * 9.0, k * 0.13)).r * 0.13; }
void main() {
  vec2 p = vUV * 2.0 - 1.0;
  vec3 d = normalize(uFwd + uRight * p.x * uLens.x + uUp * p.y * uLens.y);
  vec3 c = sky(d);
  float s = max(dot(d, uSun), 0.0);
  c += vec3(26.0, 13.0, 4.6) * smoothstep(0.99962, 0.99982, s) + vec3(1.6, 0.7, 0.22) * pow(s, 900.0);
  if (d.y > 0.0) {
    // Long clouds, lit from underneath.
    vec2 a = d.xz / (d.y + 0.16);
    float w = texture(uNoise, a * vec2(0.055, 0.17) + uTime * 0.0007).r * 0.62 + texture(uNoise, a * vec2(0.17, 0.47) - uTime * 0.0004).r * 0.26 + texture(uNoise, a * vec2(0.6, 1.4)).r * 0.12;
    float e = texture(uNoise, (a + uSun.xz * 0.20) * vec2(0.055, 0.17) + uTime * 0.0007).r;
    float k = smoothstep(0.50, 0.74, w) * smoothstep(0.015, 0.11, d.y) * (1.0 - 0.75 * smoothstep(0.35, 0.9, d.y)), t = 0.5 + 0.5 * dot(normalize(d.xz), normalize(uSun.xz));
    vec3 lit = mix(vec3(1.05, 0.46, 0.50), vec3(2.6, 1.05, 0.36), t * t * t), dark = mix(vec3(0.24, 0.21, 0.42), vec3(0.62, 0.31, 0.40), t * t);
    c = mix(c, mix(dark, lit, clamp(0.5 + (w - e) * 3.2, 0.0, 1.0)), k * 0.80);
    vec2 st = vec2(atan(d.x, d.z) * 90.0, d.y * 110.0); float tw = hash(floor(st));
    c += step(0.990, tw) * smoothstep(0.30, 0.05, length(fract(st) - 0.5)) * smoothstep(0.42, 0.85, d.y) * (1.0 - k) * vec3(0.7, 0.8, 1.1) * (0.6 + 0.4 * sin(uTime * 2.0 + tw * 900.0));
  }
  float a = atan(d.x, d.z) / 6.2831853;
  float one = ridge(a, 2.0) * 0.17 - 0.030, two = ridge(a, 3.0) * 0.13 - 0.030;
  float px = fwidth(d.y) + 1e-5;
  vec3 air = sky(normalize(vec3(d.x, 0.03, d.z)));
  c = mix(c, air * vec3(0.66, 0.62, 0.86), smoothstep(px, -px, d.y - one));
  c = mix(c, air * vec3(0.50, 0.47, 0.72), smoothstep(px, -px, d.y - two));
  o = vec4(c, 1.0);
}
