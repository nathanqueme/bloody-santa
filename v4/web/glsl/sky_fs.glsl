in vec2 vUV;
uniform vec4 uRight, uUp, uFwd;
out vec4 o;
// A range of mountains drawn on the sky, beyond anything built: how high it stands in direction `a` (0 to 1, all the way round).
float ridge(float a, float k) { return texture(uNoise, vec2(a * k, k * 0.37)).r * 0.60 + texture(uNoise, vec2(a * k * 3.0, k * 0.71)).r * 0.27 + texture(uNoise, vec2(a * k * 9.0, k * 0.13)).r * 0.13; }
float star(vec2 p, float many, out float tw) { vec2 c = floor(p); tw = grain(c + 500.0); vec2 at = vec2(grain(c + 71.0), grain(c + 913.0)) * 0.6 + 0.2; return step(1.0 - many, tw) * smoothstep(0.16, 0.02, length(fract(p) - at)); }
void main() {
  vec2 p = vUV * 2.0 - 1.0;
  vec3 d = normalize(uFwd.xyz + uRight.xyz * p.x * uUp.w * uRight.w + uUp.xyz * p.y * uUp.w), c = sky(d), glow = uSky[7].rgb;
  float s = dot(d, uSky[8].xyz), m = dot(d, uSky[9].xyz), up = max(d.y, 0.0), cover = 0.0;
  // ---- the sun, large and soft, larger as it sinks
  float disc = mix(0.99955, 0.99900, smoothstep(0.5, 0.0, uSky[8].y));
  vec3 sun = (SUNLIGHT * 5.0 + glow * 4.0) * smoothstep(disc, disc + 0.00022, s) + glow * 1.3 * pow(max(s, 0.0), 900.0);
  // ---- stars, the milky way, and light in the north
  float dim = uSky[2].w; vec3 deep = vec3(0.0);
  if (dim > 0.01 && d.y > 0.0) {
    vec3 a = abs(d); vec2 f = a.y > a.x && a.y > a.z ? d.xz / d.y : a.x > a.z ? d.zy / d.x + 9.0 : d.xy / d.z + 19.0; float t1, t2, t3;
    float band = dot(d, normalize(vec3(0.55, 0.42, -0.72))), dust = texture(uNoise, f * 0.21 + 0.1).r, milk = exp(-band * band * 22.0) * (0.30 + 1.15 * smoothstep(0.30, 0.78, dust)) * (1.0 - 0.75 * exp(-band * band * 260.0) * smoothstep(0.40, 0.62, texture(uNoise, f * 0.47).g));
    deep += (vec3(0.90, 0.95, 1.15) * star(f * 46.0, 0.10, t1) * 1.5 * (0.65 + 0.35 * sin(uTime * 2.2 + t1 * 9000.0)) + vec3(1.0, 0.92, 0.85) * star(f * 95.0, 0.10 + 0.30 * milk, t2) * 0.55);
    deep += vec3(1.3, 1.25, 1.2) * star(f * 13.0 + 3.0, 0.045, t3) * 2.6 * (0.75 + 0.25 * sin(uTime * 1.4 + t3 * 7000.0)); deep += mix(vec3(0.060, 0.075, 0.160), vec3(0.150, 0.110, 0.140), dust) * milk * 0.85;
    deep *= dim * smoothstep(0.02, 0.22, d.y);
    // Curtains: folds along a line that wanders, bright at the hem, green, then violet as they rise.
    if (uSky[3].w > 0.01 && d.z > -0.35) {
      float a0 = atan(d.x, d.z), hang = 0.0; vec3 veil = vec3(0.0);
      for (int i = 0; i < 3; i++) {
        float j = float(i), wave = texture(uNoise, vec2(a0 * 0.085 + 0.23 * j + uTime * 0.0011, 0.13 * j + uTime * 0.0016)).r, hem = 0.12 + 0.13 * j + 0.42 * (wave - 0.35), y = d.y - hem; if (y < -0.03) continue;
        float fold = texture(uNoise, vec2(a0 * (0.55 + 0.2 * j) + wave * 0.9 + uTime * 0.0035, 0.31 * j + uTime * 0.002)).g, ray = 0.35 + 1.1 * smoothstep(0.32, 0.72, fold) * (0.6 + 0.8 * texture(uNoise, vec2(a0 * 3.1 + wave * 2.0, 0.5 + uTime * 0.004)).r);
        float tall = 0.16 + 0.24 * fold, k = smoothstep(-0.018, 0.022, y) * exp(-max(y, 0.0) / tall) * ray * smoothstep(0.24, 0.52, texture(uNoise, vec2(a0 * 0.13 - uTime * 0.0013 + 0.4 * j, 0.77)).r);
        veil += mix(vec3(0.05, 0.62, 0.30), vec3(0.40, 0.14, 0.62), smoothstep(0.02, 0.36, y)) * k * (0.75 - 0.18 * j);
      }
      deep += veil * uSky[3].w * smoothstep(-0.35, 0.35, d.z) * smoothstep(0.0, 0.14, d.y) * smoothstep(1.0, 0.72, d.y) * 0.85;
    }
  }
  // ---- the moon, with her seas
  vec3 moon = vec3(0.0);
  if (uSky[9].w > 0.0 && m > 0.999) { vec3 x = normalize(cross(uSky[9].xyz, vec3(0.0, 1.0, 0.0))), y = cross(x, uSky[9].xyz); vec2 q = vec2(dot(d, x), dot(d, y)) / 0.026; float r = length(q); moon = vec3(1.55, 1.50, 1.32) * smoothstep(1.0, 0.93, r) * (0.72 + 0.42 * smoothstep(0.35, 0.65, texture(uNoise, q * 0.055 + 0.2).r)) * uSky[9].w; }
  // ---- clouds: long ones high up, heaps low down, lit from where the sun is
  if (d.y > 0.005) {
    vec2 l = normalize(uSun.xz + 1e-4), a = d.xz / (d.y + 0.13); float many = uSky[4].w, t = uTime;
    vec2 q = a * 0.105 + vec2(0.0011, 0.0006) * t; float w = texture(uNoise, q).r * 0.60 + texture(uNoise, q * 2.7 + 0.2).r * 0.26 + texture(uNoise, q * 7.1 - 0.0008 * t).r * 0.10 + texture(uNoise, q * 17.0).r * 0.04, e = texture(uNoise, q + l * 0.030).r * 0.66 + texture(uNoise, q * 2.7 + 0.2 + l * 0.055).r * 0.34;
    float k = smoothstep(0.70 - 0.32 * many, 0.90 - 0.34 * many, w) * smoothstep(0.02, 0.13, d.y), body = smoothstep(0.62 - 0.30 * many, 0.95 - 0.30 * many, w);
    vec2 z = a * vec2(0.040, 0.13); z = mat2(0.8, 0.6, -0.6, 0.8) * z + 0.0004 * t; float thin = smoothstep(0.46, 0.86, texture(uNoise, z).r * 0.55 + texture(uNoise, z * vec2(2.1, 3.3) + 0.4).r * 0.32 + texture(uNoise, z * 9.0).r * 0.13) * smoothstep(0.03, 0.22, d.y) * 0.55;
    float toward = 0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSky[8].xz + 1e-5)); vec3 lit = uSky[10].rgb * mix(0.72, 1.10, toward * toward), shadow = mix(uSky[5].rgb, uSky[2].rgb, 0.55) * 0.92 + uSky[10].rgb * 0.10;
    c = mix(c, lit * 0.90, thin * (1.0 - k)); float bright = clamp(0.58 + (w - e) * 3.4 - 0.35 * body, 0.0, 1.0); vec3 puff = mix(shadow, lit, bright);
    // A silver lining, gold in the evening.
    puff += (glow * 0.9 + SUNLIGHT * 0.25) * pow(max(s, 0.0), 14.0) * (1.0 - body) * 0.9 * uSky[8].w; c = mix(c, puff, k * 0.92); cover = max(k * 0.95, thin * 0.5);
  }
  c += deep * (1.0 - cover) + (sun * uSky[8].w * (1.0 - 0.85 * cover) + moon * (1.0 - 0.7 * cover)) * smoothstep(-0.03, 0.0, d.y);
  // ---- beyond everything: blue mountains to the north and the east, and only the sea in the south
  float a = atan(d.x, d.z) / 6.2831853, land = smoothstep(-0.78, -0.30, d.z / max(length(d.xz), 1e-3)), px = fwidth(d.y) + 1e-5; vec3 haze = sky(normalize(vec3(d.x, 0.03, d.z)));
  float one = (ridge(a, 2.0) * 0.150 - 0.020) * land - 0.004 * (1.0 - land), two = (ridge(a, 4.0) * 0.105 - 0.014) * land - 0.004 * (1.0 - land); vec3 blue = mix(haze, uSky[5].rgb, 0.45);
  c = mix(c, mix(haze, blue * vec3(0.80, 0.84, 0.96), 0.62), smoothstep(px, -px, d.y - one)); c = mix(c, mix(haze, blue * vec3(0.62, 0.68, 0.84), 0.72), smoothstep(px, -px, d.y - two)); c = mix(c, haze * 0.95, smoothstep(0.03, -0.03, d.y));
  o = vec4(min(c, vec3(24.0)), 1.0);
}
