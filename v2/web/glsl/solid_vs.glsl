#version 300 es
precision highp float;
layout(location = 0) in vec3 aCorner;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 iP;
layout(location = 3) in vec3 iX;
layout(location = 4) in vec3 iY;
layout(location = 5) in vec3 iZ;
layout(location = 6) in vec4 iHalf;
layout(location = 7) in vec4 iHue;
uniform mat4 uVP;
uniform float uRound;
out vec3 vP, vN, vL, vLN;
// How long the normal was: the land and the water say with it what lies there.
out float vTag;
flat out vec4 vHue;
flat out vec3 vHalf;
void main() {
  float b = min(iHalf.w, min(iHalf.x, min(iHalf.y, iHalf.z)));
  vec3 l = uRound > 0.5 ? aCorner * (iHalf.xyz - b) + aNormal * b : aCorner * iHalf.xyz;
  vec3 n = normalize(uRound > 0.5 ? aNormal : aNormal / iHalf.xyz);
  mat3 m = mat3(iX, iY, iZ);
  vP = iP + m * l; vN = m * n; vL = l; vLN = n; vHue = iHue; vHalf = iHalf.xyz; vTag = length(aNormal);
  gl_Position = uVP * vec4(vP, 1.0);
}
