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
// The car these rows belong to; the identity out of doors.
uniform mat4 uCar;
uniform float uRound;
// vP, vN in the world; vC in the car; vL, vLN in the solid itself.
out vec3 vP, vN, vC, vL, vLN;
out float vTag;
flat out vec4 vHue;
flat out vec4 vHalf;
void main() {
  float b = min(iHalf.w, min(iHalf.x, min(iHalf.y, iHalf.z)));
  vec3 l = uRound > 0.5 ? aCorner * (iHalf.xyz - b) + aNormal * b : aCorner * iHalf.xyz;
  vec3 n = normalize(uRound > 0.5 ? aNormal : aNormal / iHalf.xyz);
  mat3 m = mat3(iX, iY, iZ);
  vC = iP + m * l; vP = (uCar * vec4(vC, 1.0)).xyz; vN = mat3(uCar) * (m * n); vL = l; vLN = n; vHue = iHue; vHalf = iHalf; vTag = length(aNormal);
  gl_Position = uVP * vec4(vP, 1.0);
}
