// The country itself. vTag: 1 bare to 2 deep in snow; the rest is painted from height, slope and noise.
void main() {
  vec3 g = normalize(vN), n = g, p = vP, v = normalize(uEye.xyz - vP); float far = length(uEye.xyz - vP), cover = clamp(vTag - 1.0, 0.0, 1.0), y = p.y;
  float near = smoothstep(60.0, 8.0, far), mid = smoothstep(520.0, 60.0, far);
  vec4 t1 = texture(uNoise, p.xz * 0.0019), t2 = texture(uNoise, p.xz * 0.0117 + 0.37), t3 = texture(uNoise, p.xz * 0.071 + 0.11), t4 = texture(uNoise, p.xz * 0.43);
  float a = t1.r * 0.55 + t2.r * 0.30 + t3.r * 0.15, b = t1.g * 0.5 + t2.g * 0.35 + t3.g * 0.15;
  // ---- meadows: greens that turn to gold, in fields that somebody mows
  vec2 f = mat2(0.94, 0.34, -0.34, 0.94) * p.xz + 26.0 * (t1.rg - 0.5); f.x += 31.0 * floor(f.y / 74.0); vec2 id = floor(f / vec2(112.0, 74.0)), e = abs(fract(f / vec2(112.0, 74.0)) - 0.5) * vec2(112.0, 74.0);
  float own = hash(id + 11.0), turn = hash(id + 47.0), mown = step(0.42, own) * smoothstep(0.93, 0.975, g.y) * smoothstep(0.62, 0.50, b), rim = min(56.0 - e.x, 37.0 - e.y);
  vec3 wild = mix(vec3(0.150, 0.205, 0.040), vec3(0.330, 0.270, 0.060), smoothstep(0.34, 0.68, a)); wild = mix(wild, vec3(0.105, 0.150, 0.035), 0.6 * smoothstep(0.50, 0.70, t2.g)); wild *= 0.80 + 0.42 * t3.r;
  vec3 crop = turn < 0.36 ? vec3(0.200, 0.275, 0.050) : turn < 0.66 ? vec3(0.420, 0.320, 0.085) : turn < 0.86 ? vec3(0.275, 0.300, 0.060) : vec3(0.300, 0.175, 0.080);
  float way = dot(p.xz, turn < 0.5 ? vec2(0.94, 0.34) : vec2(-0.34, 0.94)), row = sin(way * 1.15), line = 0.10 * row * smoothstep(340.0, 90.0, far) + 0.09 * sin(way * 7.4) * smoothstep(55.0, 14.0, far);
  crop *= 0.90 + 0.22 * t3.r + line;
  vec3 c = mix(wild, crop, mown * smoothstep(0.6, 2.6, rim)); c *= 1.0 - 0.38 * mown * smoothstep(3.0, 0.8, abs(rim - 0.9)) * mid;
  // Blades, close by, and specks of flowers.
  c *= mix(1.0, 0.70 + 0.60 * t4.r, 0.75 * mid) * mix(1.0, 0.72 + 0.56 * texture(uNoise, p.xz * 1.9).g, near);
  vec2 s = floor(p.xz * 3.6); float bloom = step(0.975, grain(s)) * step(0.55, t2.b + 0.25 * t3.g) * smoothstep(0.34, 0.16, length(fract(p.xz * 3.6) - 0.5)) * smoothstep(46.0, 12.0, far);
  c = mix(c, grain(s + 7.0) < 0.5 ? vec3(0.85, 0.80, 0.70) : grain(s + 9.0) < 0.5 ? vec3(0.80, 0.52, 0.06) : vec3(0.50, 0.20, 0.55), bloom);
  // ---- under the trees: moss, needles and fallen leaves
  float shadeOf = smoothstep(0.50, 0.62, b + 0.10 * (t3.r - 0.5));
  vec3 floorOf = mix(vec3(0.105, 0.070, 0.028), vec3(0.090, 0.115, 0.028), smoothstep(0.4, 0.6, t3.g)); floorOf = mix(floorOf, vec3(0.42, 0.18, 0.035), 0.55 * smoothstep(0.56, 0.74, t4.b) * smoothstep(0.35, 0.60, a)); c = mix(c, floorOf, shadeOf * 0.72);
  // Woods too far away to be trees.
  float line2 = smoothstep(205.0, 130.0, y + 90.0 * (t1.g - 0.5)) * smoothstep(3.0, 9.0, y) * smoothstep(0.60, 0.76, g.y), woods = line2 * smoothstep(0.44, 0.53, b + 0.16 * (t2.b - 0.5)) * smoothstep(480.0, 820.0, far);
  float crowns = texture(uNoise, p.xz * 0.034).b; vec3 tree = mix(vec3(0.028, 0.050, 0.030), mix(vec3(0.050, 0.070, 0.026), vec3(0.30, 0.150, 0.030), smoothstep(0.46, 0.62, t1.r + 0.3 * (t3.g - 0.5)) * (1.0 - cover)), smoothstep(0.35, 0.75, crowns));
  // ---- steep: scree, then rock in ledges
  vec3 big = vec3(t2.r - t2.g, 0.0, t2.g - t1.r) * 0.55 + vec3(t3.r - 0.5, 0.0, t3.g - 0.5) * 0.65 * mid; vec3 rough = normalize(g + big);
  float bed = y * 0.16 + 5.0 * t2.r + 1.6 * t3.g, ledge = 0.5 + 0.5 * sin(bed * 6.2832), steep = g.y + 0.16 * (t2.r - 0.5) + 0.10 * (t3.g - 0.5) + 0.05 * (ledge - 0.5);
  vec3 stone = mix(vec3(0.150, 0.130, 0.140), vec3(0.420, 0.360, 0.320), clamp(0.55 * t2.r + 0.45 * ledge + 0.35 * (t3.r - 0.5), 0.0, 1.0)); stone *= 0.70 + 0.50 * mix(0.5, t4.b, mid) + 0.25 * (t3.b - 0.5); stone = mix(stone, stone * vec3(1.18, 0.98, 0.78), t1.g);
  float rock = smoothstep(0.80, 0.70, steep), scree = smoothstep(0.88, 0.80, steep) * (1.0 - rock);
  c = mix(c, vec3(0.270, 0.235, 0.205) * (0.62 + 0.75 * mix(0.5, t4.b, mid)), scree * 0.72); c = mix(c, stone, rock); n = normalize(mix(g, rough, 0.30 + 0.70 * rock));
  n = normalize(n + vec3(t4.r - 0.5, 0.0, t4.g - 0.5) * 0.35 * near);
  c = mix(c, tree * (0.75 + 0.6 * crowns), woods * (1.0 - rock) * 0.92); n = normalize(n + (vec3(crowns, 0.5, t3.r) - 0.5) * 0.9 * woods);
  // ---- the shore: pale sand, wet and dark where the sea was
  float sand = smoothstep(2.3, 1.2, y + 1.3 * (t3.r - 0.5)) * (1.0 - rock); vec3 beach = mix(vec3(0.62, 0.48, 0.31), vec3(0.50, 0.41, 0.31), t2.g) * (0.86 + 0.24 * t4.r); beach *= mix(0.42, 1.0, smoothstep(0.15, 0.95, y + 0.3 * (t3.g - 0.5))); c = mix(c, beach, sand);
  if (y < 0.4) c *= mix(vec3(0.30, 0.55, 0.55), vec3(1.0), smoothstep(-2.5, 0.4, y));
  // ---- snow: as deep as the land says, thinner where it is steep, and always on the heights
  float high = smoothstep(150.0, 235.0, y + 70.0 * (t1.g - 0.5) + 30.0 * (t2.r - 0.5)), deep = max(cover, high), hold = smoothstep(0.62, 0.78, steep + 0.10 * deep + 0.10 * (ledge - 0.5) * rock);
  float patchy = smoothstep(0.02, 0.22, deep - 0.75 * (0.30 + 0.55 * t3.r + 0.30 * (t2.g - 0.5)) * (1.0 - deep)), snow = patchy * hold * (1.0 - sand * 0.7) * mix(1.0, 0.45 + 0.35 * smoothstep(0.62, 0.35, crowns), woods);
  Skin k = skin(c, n, mix(0.90, 0.96, rock)); k.spec = 0.02; k.wrap = 0.12; k.mirror = 0.25; k.sheen = 0.25 * (1.0 - rock); k.soft = 0.30 * (1.0 - rock) * (1.0 - woods);
  if (snow > 0.01) {
    vec3 drift = normalize(g + vec3(slopeOf(p.xz * 0.017, 0.012), 0.0).xzy * 0.55 * smoothstep(900.0, 60.0, far) + vec3(t4.r - t4.g, 0.0, t4.g - 0.5) * 0.16 * near + big * 0.25 * high);
    vec3 white = vec3(0.90, 0.92, 0.985) * (0.94 + 0.08 * a);
    // Glaciers: blue ice, broken across the slope.
    float ice = high * smoothstep(0.54, 0.66, t1.r + 0.22 * (t2.g - 0.5)) * smoothstep(0.74, 0.88, g.y), crack = smoothstep(0.16, 0.0, abs(fract(y * 0.085 + 2.5 * t2.r) - 0.5)); white = mix(white, vec3(0.42, 0.68, 0.86), ice * (0.42 + 0.50 * crack));
    k.c = mix(k.c, white, snow); k.n = normalize(mix(k.n, drift, snow)); k.soft = mix(k.soft, 0.34, snow); k.wrap = mix(k.wrap, 0.24, snow); k.rough = mix(k.rough, 0.72, snow); k.sheen *= 1.0 - snow;
#ifndef FAR_LOOK
    k.glow = snow * (SUNLIGHT + vec3(0.1, 0.12, 0.16)) * step(0.9965, grain(floor(p.xz * 48.0))) * pow(max(dot(reflect(-v, k.n), uSun), 0.0), 3.0) * 1.2 * near;
#endif
  }
#ifdef FAR_LOOK
  if (y < -0.1) discard;
#endif
  o = vec4(air(shine(k), vP), 1.0);
}
