// Sea, fjord and river. vTag: 1 out in the deep, 2 at the shore. uMirror is the picture in the water, uSeen how much to believe it.
uniform sampler2D uMirror;
uniform vec4 uSeen;
void main() {
  vec3 g = normalize(vN), v = uEye.xyz - vP; if (g.y < 0.0) g = -g; float far = length(v); v /= far; vec2 p = vP.xz; float edge = clamp(vTag - 1.0, 0.0, 1.0), t = uTime;
  float fall = max(smoothstep(0.010, 0.16, length(g.xz)), smoothstep(0.35, 1.2, vP.y)), steep = smoothstep(0.10, 0.60, length(g.xz));
  // Waves: three sheets of the same ripples drifting over each other, and long swells far out.
  vec2 w; float foam = 0.0;
  if (fall < 0.5) {
    vec2 a = texture(uNoise, p * 0.0170 + vec2(0.0040, 0.0025) * t).rg, b = texture(uNoise, p.yx * 0.0530 + vec2(-0.0070, 0.0080) * t).rg, c = texture(uNoise, p * 0.190 + vec2(0.021, -0.017) * t).rg;
    w = (a - 0.5) * 0.13 + (b - 0.5) * 0.13 * smoothstep(2200.0, 100.0, far) + (c - 0.5) * 0.13 * smoothstep(420.0, 20.0, far);
    if (far < 60.0) w += (texture(uNoise, p * 0.71 + vec2(-0.05, 0.06) * t).rg - 0.5) * 0.12 * smoothstep(60.0, 8.0, far);
    // The sea breathes on the sand: two lines of foam that come and go, and lace between.
    float lace = texture(uNoise, p * 0.17 + 0.02 * t).b * 0.6 + texture(uNoise, p * 0.47 - 0.015 * t).b * 0.4, beat = fract(edge * 3.0 - t * 0.085 + 0.5 * a.r);
    foam = smoothstep(0.62, 0.94, edge + 0.42 * (lace - 0.35)) * 0.85 + smoothstep(0.35, 0.75, edge) * smoothstep(0.80, 0.98, beat) * smoothstep(0.35, 0.62, lace) * 0.8;
    foam += smoothstep(0.71, 0.80, a.r * 0.5 + b.g * 0.5 + 0.10 * c.r) * 0.35 * (1.0 - edge) * smoothstep(900.0, 100.0, far);
  } else {
    vec2 way = normalize(g.xz + 1e-4); float run = mix(1.6, 6.0, steep), a = fract(t * 0.45), b = fract(t * 0.45 + 0.5), k = abs(a - 0.5) * 2.0;
    vec2 pa = p - way * a * run * 2.0 + vec2(0.0, vP.y * 0.7), pb = p - way * b * run * 2.0 + vec2(7.3, vP.y * 0.7);
    vec3 s = mix(texture(uNoise, pa * 0.21).rgb, texture(uNoise, pb * 0.21).rgb, k), u = mix(texture(uNoise, pa * 0.63).rgb, texture(uNoise, pb * 0.63).rgb, k);
    w = (s.rg - 0.5) * mix(0.35, 1.1, steep) + (u.rg - 0.5) * 0.35; foam = smoothstep(0.62 - 0.46 * steep, 0.90 - 0.40 * steep, s.b * 0.6 + u.b * 0.4 + 0.25 * edge);
  }
  foam = clamp(foam, 0.0, 1.0) * smoothstep(2600.0, 300.0, far) * (1.0 - 0.35 * smoothstep(100.0, 800.0, far));
  vec3 n = normalize(g + vec3(w.x, 0.0, w.y)); float nv = max(dot(n, v), 0.0), calm = max(dot(g, v), 0.0);
  float dark = under(vP), sh = uSky[0].w > 0.0 ? shade(vP + vec3(0.0, 0.1, 0.0), vec3(0.0, 1.0, 0.0)) : 0.0; vec3 light = SUNLIGHT * sh, day = uSky[2].rgb * 0.85 + SUNLIGHT * max(uSun.y, 0.0) * (0.25 + 0.55 * sh);
  // What is under the surface: deep blue-green, and turquoise where the sand comes up.
  vec3 deep = vec3(0.012, 0.075, 0.105), shoal = vec3(0.075, 0.330, 0.320), body = mix(deep, shoal, smoothstep(0.06, 0.85, edge) * 0.9 + 0.10 * fall); body = mix(body, vec3(0.36, 0.40, 0.30), smoothstep(0.86, 1.0, edge) * (1.0 - fall) * 0.6);
  vec3 col = body * day + vec3(0.02, 0.10, 0.085) * light * 0.35 * pow(max(dot(-v, normalize(vec3(uSun.x, 0.15, uSun.z))), 0.0), 3.0);
  vec3 r = reflect(-v, n); r.y = abs(r.y) + 0.015; r = normalize(r); vec3 seen = sky(r);
#ifndef FAR_LOOK
  if (uSeen.x > 0.5 && fall < 0.5) {
    vec2 uv = gl_FragCoord.xy * uSeen.yz + vec2(w.x * 0.45, w.y * 0.45 + abs(w.x) * 0.10) * mix(0.55, 0.16, smoothstep(30.0, 900.0, far));
    vec4 m = texture(uMirror, clamp(uv, 0.002, 0.998)); seen = mix(seen, m.rgb / max(m.a, 0.01), clamp(m.a, 0.0, 1.0));
  }
#endif
  float fr = 0.025 + 0.90 * pow(1.0 - mix(calm, nv, 0.6), 4.2); col = mix(col, seen * vec3(0.90, 0.95, 1.0), clamp(fr, 0.0, 0.93));
  // The road of light under the sun, and its sparks.
  vec3 h = normalize(v + uSun); float nh = max(dot(n, h), 0.0), wide = mix(420.0, 120.0, smoothstep(60.0, 1200.0, far));
  float spark = texture(uNoise, p * 0.9 + vec2(0.07, -0.05) * t).r * texture(uNoise, p.yx * 0.37 - vec2(0.03, 0.05) * t).g; spark = mix(1.0, smoothstep(0.22, 0.52, spark) * 3.2, smoothstep(900.0, 60.0, far));
  col += light * (pow(nh, wide) * 1.9 * spark + pow(nh, 38.0) * 0.12) * (0.35 + 0.65 * fr) * (1.0 - foam);
  col = mix(col, vec3(0.86, 0.90, 0.94) * (uSky[2].rgb * 0.75 + light * max(uSun.y + 0.12, 0.10) * 0.95), foam * 0.88);
  // Lamps on the quay draw long trembling lines.
  for (int i = 0; i < 12; i++) { vec4 l = uLamps[i * 2]; if (l.w <= 0.0) continue; vec3 d = l.xyz - vP; float e = length(d); if (e > l.w * 5.0) continue; vec3 q = normalize(d / e + v); float along = max(dot(normalize(vec3(n.x * 1.4, n.y, n.z * 1.4)), q), 0.0); col += uLamps[i * 2 + 1].rgb * pow(along, 260.0) * 1.6 / (1.0 + 0.02 * e * e) + body * uLamps[i * 2 + 1].rgb * 0.3 / (1.0 + e * e * 0.3); }
  col *= 1.0 - 0.9 * dark; o = vec4(air(min(col, vec3(20.0)), vP), 1.0);
}
