in vec2 vUV;
uniform vec3 uRight, uUp, uFwd;
uniform vec2 uLens;
out vec4 o;
void main() {
  vec2 p = vUV * 2.0 - 1.0;
  vec3 d = normalize(uFwd + uRight * p.x * uLens.x + uUp * p.y * uLens.y);
  vec3 c = back(d);
  if (d.y > 0.0) {
    // Tall banks on the horizon, and the sun itself.
    vec2 a = vec2(atan(d.x, d.z) * 0.4774, d.y);
    vec2 q = a * vec2(1.0, 1.5);
    float mass = texture(uNoise, vec2(a.x, 0.21)).r, h = mass * 0.55 + texture(uNoise, q * 1.0 + 0.1).b * 0.50;
    float bank = smoothstep(0.02, 0.10, h * 0.34 - d.y - 0.07);
    float lit = clamp(0.56 + 2.2 * (texture(uNoise, q + 0.1).b - texture(uNoise, q + vec2(0.012, 0.112)).b) + d.y * 1.6, 0.0, 1.0);
    c = mix(c, mix(cloudLow() * 0.6 + cloudTop() * 0.35, cloudTop() * 0.9, lit), bank * 0.9 * smoothstep(-0.005, 0.05, d.y));
    // Stars, once it is dark enough.
    vec2 st = vec2(atan(d.x, d.z) * 90.0, d.y * 110.0);
    float tw = hash(floor(st));
    c += clamp(uMood - 2.0, 0.0, 1.0) * step(0.988, tw) * smoothstep(0.35, 0.05, length(fract(st) - 0.5)) * (1.0 - bank) * vec3(0.9, 1.0, 1.3) * (0.6 + 0.4 * sin(uTime * 2.0 + tw * 900.0));
    c += sunHue() * vec3(4.6, 3.8, 2.9) * smoothstep(0.99935, 0.9997, dot(d, uSun));
  }
  o = vec4(c, 1.0);
}
