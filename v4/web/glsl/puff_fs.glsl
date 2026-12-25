in vec2 vQ;
flat in vec4 vHue;
flat in vec2 vHow;
out vec4 o;
// Colour already times cover; cover is 0 for what only adds light.
void main() {
  float r = length(vQ), seed = vHow.x, a = vHow.y;
  if (vHue.w < 0.5) {
    float w = texture(uNoise, vQ * 0.13 + seed * 0.173 + uTime * 0.006).r * 0.6 + texture(uNoise, vQ * 0.31 - seed * 0.31).r * 0.4;
    float k = smoothstep(1.0, 0.15, r + (w - 0.45) * 0.9) * smoothstep(1.0, 0.8, r) * a;
    vec3 c = vHue.rgb * (0.80 + 0.45 * w + 0.15 * vQ.y);
    o = vec4(c * k, k);
  } else if (vHue.w < 1.5) {
    float y = vQ.y * 0.5 + 0.5, w = texture(uNoise, vec2(vQ.x * 0.10 + seed * 0.37, y * 0.16 - uTime * 0.42)).r - 0.5;
    float x = vQ.x + w * 1.5 * y, body = smoothstep(0.62 * (1.0 - y) + 0.03, 0.0, abs(x)) * smoothstep(0.0, 0.12, y) * smoothstep(1.0, 0.55, y + w * 0.6);
    o = vec4(mix(vHue.rgb * vec3(0.8, 0.35, 0.15), vHue.rgb * vec3(1.0, 1.25, 1.5), body * (1.0 - y)) * body * a, 0.0);
  } else if (vHue.w < 2.5) {
    o = vec4(vHue.rgb * smoothstep(1.0, 0.0, r) * a, 0.0);
  } else {
    // A flake.
    float k = smoothstep(1.0, 0.25, r) * a; o = vec4(vHue.rgb * k, k);
  }
}
