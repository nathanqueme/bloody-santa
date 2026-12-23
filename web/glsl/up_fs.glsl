#version 300 es
precision highp float;
in vec2 vUV; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o;
void main() {
  vec3 c = texture(uTex, vUV).rgb * 0.25;
  for (int i = 0; i < 4; i++) { vec2 k = vec2(i & 1, i >> 1) * 2.0 - 1.0; c += texture(uTex, vUV + k * uPx).rgb * 0.1875; }
  o = vec4(c, 1.0);
}
