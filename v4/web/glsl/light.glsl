// Shadows, lamps and the light of the hour, for everything that is not sky. Put before solid_fs, land_fs, water_fs and glass_fs.
// With FAR_LOOK it is the plain version for the picture in the water.
in vec3 vP, vN, vC, vL, vLN;
in float vTag;
flat in vec4 vHue;
flat in vec4 vHalf;
uniform mat4 uNear, uFar, uVast, uCar;
uniform highp sampler2DShadow uShadow, uShade, uWide;
uniform vec4 uLamps[24];
// 0 out of doors, else one more than the number of the car.
uniform float uAboard;
// The room in this car: from and to along it, floor and ceiling.
uniform vec4 uRoom;
// The nearest tunnel: its middle line and metres from its mouth; then how many points, how long, how dark.
uniform vec4 uBore[9], uBoreHow;
out vec4 o;
const vec2 K8[8] = vec2[8](vec2(0.1, 0.2), vec2(-0.7, 0.3), vec2(0.6, -0.6), vec2(0.3, 0.9), vec2(-0.4, -0.8), vec2(0.95, 0.2), vec2(-0.2, -0.3), vec2(-0.9, -0.3));
float smooth01(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float speck() { return fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); }
vec2 face(vec3 l, vec3 n) { vec3 a = abs(n); return a.y > a.x && a.y > a.z ? l.xz : a.x > a.z ? l.zy : l.xy; }
vec2 slopeOf(vec2 p, float k) { return vec2(texture(uNoise, p + vec2(k, 0.0)).r - texture(uNoise, p - vec2(k, 0.0)).r, texture(uNoise, p + vec2(0.0, k)).r - texture(uNoise, p - vec2(0.0, k)).r); }
// The shadow of the mountains, from the great map of the whole country.
float vast(vec3 p) {
  vec3 q = (uVast * vec4(p + vec3(0.0, 2.0, 0.0), 1.0)).xyz * 0.5 + 0.5; if (any(lessThan(q, vec3(0.01))) || any(greaterThan(q, vec3(0.99)))) return 1.0;
  float s = 0.0; for (int i = 0; i < 4; i++) s += texture(uWide, vec3(q.xy + K8[i] * 0.0012, q.z - 0.0012));
  return s * 0.25;
}
// 1 in the sun. Three maps, one inside the other: the train and what stands by it, the country round it, and all of it.
float shade(vec3 p, vec3 n) {
#ifdef FAR_LOOK
  return vast(p);
#else
  float a = speck() * 6.2832, near = 0.0, s = 0.0; mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a));
  float cell = uAt.w / 1024.0;
  vec3 q = (uNear * vec4(p + n * cell * 1.6, 1.0)).xyz * 0.5 + 0.5; vec2 e = abs(q.xy * 2.0 - 1.0);
  if (q.z > 0.005 && q.z < 0.995) near = 1.0 - smoothstep(0.86, 0.97, max(e.x, e.y));
  if (near > 0.0) { for (int i = 0; i < 8; i++) s += texture(uShadow, vec3(q.xy + r * K8[i] * 0.0011, q.z - 0.00016)); s /= 8.0; if (near >= 1.0) return s; }
  float w = 1.0; q = (uFar * vec4(p + n * 0.35, 1.0)).xyz * 0.5 + 0.5; e = abs(q.xy * 2.0 - 1.0);
  float mid = q.z > 0.005 && q.z < 0.995 ? 1.0 - smoothstep(0.80, 0.97, max(e.x, e.y)) : 0.0;
  if (mid > 0.0) { w = 0.0; for (int i = 0; i < 6; i++) w += texture(uShade, vec3(q.xy + r * K8[i] * 0.0011, q.z - 0.0005)); w /= 6.0; }
  if (mid < 1.0) w = mix(vast(p), w, mid);
  return mix(w, s, near);
#endif
}
// 1 deep in the tunnel, 0 outside: for the train that drives in as for the wall.
float under(vec3 p) {
  int n = int(uBoreHow.x); if (n < 2) return 0.0;
  float k = 0.0;
  for (int i = 0; i + 1 < n; i++) {
    vec3 a = uBore[i].xyz, d = uBore[i + 1].xyz - a, m = p - a; float t = dot(m, d) / dot(d, d); if (t < -0.02 || t > 1.02) continue;
    m -= d * t; if (m.y < -2.5 || m.y > 7.6) continue;
    float at = mix(uBore[i].w, uBore[i + 1].w, t); k = max(k, smoothstep(5.6, 4.6, length(m.xz)) * smoothstep(-1.0, 13.0, min(at, uBoreHow.y - at)));
  }
  return k * uBoreHow.z;
}
// What everything is made of: `metal` 0 or 1, `sheen` for cloth, `soft` for what light comes through, `mirror` how clearly it shows the world.
struct Skin { vec3 c, n; float rough, spec, metal, sheen, soft, wrap, mirror; vec3 glow; };
Skin skin(vec3 c, vec3 n, float rough) { return Skin(c, n, rough, 0.04, 0.0, 0.0, 0.0, 0.0, 1.0, vec3(0.0)); }
// 1 for what is inside a carriage: between its lining, its floor and its ceiling.
float inside() {
  if (uAboard < 0.5) return 0.0;
  vec3 c = vC; float edge = smoothstep(1.50, 1.47, abs(c.x)) * smoothstep(uRoom.x - 0.02, uRoom.x + 0.02, c.z) * smoothstep(uRoom.y + 0.02, uRoom.y - 0.02, c.z);
  return edge * step(uRoom.z - 0.03, c.y) * step(c.y, uRoom.w + 0.02);
}
// What a polished thing in the carriage sees along `r`: the windows and the country in them, the ceiling, dark wood.
vec3 parlour(vec3 r, float rough, float dark) {
  vec3 l = vec3(dot(r, uCar[0].xyz), dot(r, uCar[1].xyz), dot(r, uCar[2].xyz));
  // Never quite along the car: that way there is no wall to meet.
  float x = abs(l.x) < 1e-3 ? (l.x < 0.0 ? -1e-3 : 1e-3) : l.x, t = max((1.45 * sign(x) - vC.x) / x, 0.0), b = 0.03 + 0.35 * rough;
  vec3 h = vC + l * t; float pane = smoothstep(1.88 - b, 1.88 + b, h.y) * smoothstep(3.25 + b, 3.25 - b, h.y) * smoothstep(1.15 + b, 1.15 - b, abs(mod(h.z + 0.6, 2.5) - 1.25)) * exp(-t * 0.10);
  vec3 wood = vec3(0.30, 0.16, 0.08) * (uSky[2].rgb * 0.40 * (1.0 - dark) + vec3(0.30, 0.19, 0.10) * max(uHere.x, dark)) * (0.7 + 0.5 * l.y);
  return mix(wood, sky(r) * 0.9 * (1.0 - dark), pane);
}
vec3 shine(Skin k) {
  vec3 v = normalize(uEye.xyz - vP), g = normalize(vN), n = k.n, c = k.c;
  float dark = under(vP), room = inside();
  if (dot(g, v) < 0.0 && uAboard < 0.5) g = -g;
  float nl = dot(n, uSun), sun = clamp((nl + k.wrap) / (1.0 + k.wrap), 0.0, 1.0), sh = 0.0;
  if (sun > 0.0 && uSky[0].w > 0.0 && dark < 0.98) sh = shade(vP, g) * (1.0 - smoothstep(0.05, 0.6, dark));
  vec3 light = SUNLIGHT * sh, up = uSky[2].rgb, low = uSky[3].rgb;
  // From above the sky, from below the ground; the side under the sun is warmer.
  float side = 0.5 + 0.5 * dot(normalize(n.xz + 1e-4), normalize(uSky[8].xz)), level = 1.0 - abs(n.y);
  vec3 amb = mix(low, up, 0.5 + 0.5 * n.y) + uSky[7].rgb * uSky[8].w * 0.085 * level * side * side;
  amb = mix(amb, vec3(0.050, 0.040, 0.034) + vec3(0.03, 0.02, 0.012) * n.y, dark);
  if (room > 0.0) {
    vec3 l = vec3(dot(n, uCar[0].xyz), dot(n, uCar[1].xyz), dot(n, uCar[2].xyz)); float a = clamp(0.52 + 0.48 * l.x + 0.12 * l.y, 0.0, 1.0), b = clamp(0.52 - 0.48 * l.x + 0.12 * l.y, 0.0, 1.0);
    float da = 1.6 - vC.x, db = 1.6 + vC.x, w = a * a / (0.75 + 0.42 * da * da) + b * b / (0.75 + 0.42 * db * db);
    // Darker down by the floor and under the seats.
    w *= mix(0.42, 1.0, smoothstep(uRoom.z - 0.1, uRoom.z + 0.95, vC.y)) * mix(1.0, 0.80, smoothstep(3.0, 3.6, vC.y));
    vec3 day = (up * 0.80 + low * 0.55) * w + (up * 0.10 + SUNLIGHT * 0.050 * uSky[0].w) * vec3(1.0, 0.74, 0.50);
    vec3 inn = day * (1.0 - dark) + vec3(0.115, 0.074, 0.040) * max(uHere.x, dark) * (0.85 + 0.15 * l.y);
    amb = mix(amb, inn, room);
  }
  vec3 h = normalize(v + uSun), r = reflect(-v, n);
  float nh = max(dot(n, h), 0.0), nv = max(dot(n, v), 0.02), a2 = max(k.rough * k.rough * k.rough * k.rough, 0.0005), dg = nh * nh * (a2 - 1.0) + 1.0, fr = pow(1.0 - nv, 5.0);
  float ds = min(a2 / (3.1416 * dg * dg) * 0.25 / mix(nv, 1.0, 0.4), 9.0);
  vec3 F = mix(vec3(k.spec), c, k.metal), body = c * (1.0 - 0.80 * k.metal);
  vec3 col = body * (light * sun + amb) + F * light * ds * max(nl, 0.0);
  vec3 m = F + (1.0 - F) * fr * (1.0 - k.rough);
  if (k.mirror * max(m.r, m.b) > 0.012) {
    vec3 seen = r.y > -0.08 ? sky(normalize(vec3(r.x, abs(r.y) + 0.02, r.z))) : vec3(0.0);
    // Below the horizon, the ground.
    seen = mix(low * vec3(0.42, 0.44, 0.38), seen, smoothstep(-0.08 - 0.5 * k.rough, 0.06 + 0.3 * k.rough, r.y)) * (1.0 - dark) + vec3(0.05, 0.034, 0.02) * dark;
    if (room > 0.5) seen = parlour(r, k.rough, dark);
    col += seen * m * k.mirror * (1.0 - 0.55 * k.rough);
  }
  col += c * k.sheen * pow(1.0 - nv, 2.5) * (amb + SUNLIGHT * 0.22 * sh);
  // Through leaves, wool and snow, when the sun is behind them.
  if (k.soft > 0.0) col += c * k.soft * SUNLIGHT * (0.30 + 0.70 * sh) * (1.0 - dark) * (1.0 - room) * uSky[0].w * (0.30 * pow(max(dot(-v, uSun), 0.0), 3.0) + 0.16 * clamp(-nl, 0.0, 1.0));
#ifndef FAR_LOOK
  for (int i = 0; i < 12; i++) {
    vec4 l = uLamps[i * 2]; if (l.w <= 0.0) continue;
    vec3 d = l.xyz - vP; float e = length(d); if (e > l.w) continue;
    float w = 1.0 - e / l.w, q = w * w / (0.55 + 0.30 * e * e) * 1.45; d /= max(e, 1e-3);
    col += uLamps[i * 2 + 1].rgb * q * (body * (max(dot(n, d), 0.0) * 0.82 + 0.18) + F * pow(max(dot(n, normalize(d + v)), 0.0), mix(160.0, 6.0, k.rough)) * mix(5.0, 0.3, k.rough));
  }
#endif
  return min(col + k.glow, vec3(24.0));
}
// The plain way to ask.
vec3 lit(vec3 c, vec3 n, float rough, vec3 spec) { Skin k = skin(c, n, rough); k.spec = spec.g; return shine(k); }
// How much snow lies out of doors at this height.
float winter(float y) { return smooth01((y - 40.0) / 35.0); }
