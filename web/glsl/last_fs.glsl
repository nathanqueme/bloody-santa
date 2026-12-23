#version 300 es
precision highp float;
in vec2 vUV; uniform sampler2D uTex, uBloom; uniform float uTime; out vec4 o;
vec3 film(vec3 x) { x *= 0.70; return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
void main() {
  vec2 d = vUV - 0.5; float r = dot(d, d);
  vec3 c = texture(uTex, vUV).rgb;
  c += texture(uBloom, vUV).rgb * 0.16;
  c = film(c);
  c = mix(vec3(dot(c, vec3(0.21, 0.71, 0.08))), c, 1.30);
  c *= 1.0 - 0.55 * r;
  c = pow(c, vec3(1.0 / 2.2));
  c += (fract(sin(dot(gl_FragCoord.xy + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
  o = vec4(c, 1.0);
}
