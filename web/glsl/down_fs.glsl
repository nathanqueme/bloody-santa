#version 300 es
precision highp float;
in vec2 vUV; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst; out vec4 o;
void main() {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 4; i++) { vec2 k = vec2(i & 1, i >> 1) * 2.0 - 1.0; vec3 s = texture(uTex, vUV + k * uPx).rgb; if (uFirst > 0.5) s = max(s - 1.6, 0.0) / (1.0 + 0.25 * max(s.r, max(s.g, s.b))); c += s; }
  o = vec4(c * 0.25, 1.0);
}
