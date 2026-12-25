// A pane. Colour already times cover: clear glass covers almost nothing and only adds what it mirrors. `hue.x` is how much frost it gathers.
void main() {
  vec3 n = normalize(vN), v = normalize(uEye.xyz - vP); float side = dot(n, v); if (side < 0.0) { n = -n; side = -side; }
  float dark = under(vP), fr = 0.035 + 0.75 * pow(1.0 - side, 5.0), cold = max(smoothstep(58.0, 92.0, vP.y), uHere.z); bool within = uAt.x < 5.5;
  // From the axis of the car: is the eye on this pane's inner side?
  vec3 r = reflect(-v, n), seen, add = vec3(0.0); float cover = 0.0;
  if (within) {
    // The room, faintly, more of it when it is dark outside: warm wood, and the lamps as soft stars.
    float night = max(uHere.x, dark); seen = vec3(0.30, 0.17, 0.085) * (0.10 + 0.42 * night) + uSky[2].rgb * 0.06 * (1.0 - night); add = seen * fr * 0.9;
    for (int i = 0; i < 12; i++) { vec4 l = uLamps[i * 2]; if (l.w <= 0.0) continue; vec3 d = l.xyz - vP; float e = length(d); if (e > 6.0) continue; float s = max(dot(r, d / e), 0.0); add += uLamps[i * 2 + 1].rgb * (0.050 * pow(s, 90.0) + 0.006 * pow(s, 9.0)) * (0.25 + 0.75 * night); }
    // Sun on the dust of the glass.
    add += SUNLIGHT * 0.020 * uSky[0].w * (1.0 - dark) * pow(max(dot(-v, uSun), 0.0), 6.0) * (0.5 + texture(uNoise, vL.zy * 0.7 + vL.x).r);
  } else {
    vec3 w = normalize(vec3(r.x, abs(r.y) + 0.02, r.z)); seen = r.y > 0.0 ? sky(w) : uSky[3].rgb * 0.5; fr = 0.10 + 0.75 * pow(1.0 - side, 4.0);
    vec3 h = normalize(v + uSun); add = seen * fr * (1.0 - dark) + SUNLIGHT * uSky[0].w * (1.0 - dark) * pow(max(dot(n, h), 0.0), 900.0) * 3.0; cover = fr * 0.8 + 0.12 * (1.0 - uHere.x);
  }
  // Frost: ferns that grow from the corners.
  if (vHue.r > 0.01 && cold > 0.01) {
    vec2 q = face(vL, vLN), s = face(vHalf.xyz, vLN); vec2 e = max(s - abs(q), 0.0); float corner = 1.0 / (1.0 + 9.0 * e.x * e.y / max(min(s.x, s.y), 0.05) + 5.0 * min(e.x, e.y));
    float a = texture(uNoise, q * 0.55).b, b = abs(texture(uNoise, q * 1.7 + 0.3).r - 0.5), c = texture(uNoise, q * 4.7).b, fern = 0.45 * a + 0.35 * (1.0 - 5.0 * b) + 0.30 * c;
    float k = smoothstep(1.02 - 0.30 * cold, 1.38 - 0.30 * cold, corner + 0.42 * fern) * vHue.r * cold * 0.80; vec3 ice = vec3(0.86, 0.93, 1.0) * (uSky[2].rgb * 0.85 + SUNLIGHT * 0.12 * uSky[0].w) * (1.0 - dark) + vec3(0.10, 0.07, 0.045) * max(uHere.x, dark);
    add = mix(add, ice * (0.75 + 0.4 * c), k); cover = mix(cover, 1.0, k);
  }
  o = vec4(add, cover);
}
