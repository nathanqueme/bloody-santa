#version 300 es
precision highp float;
layout(location = 0) in vec3 aCorner;
layout(location = 2) in vec3 iP;
layout(location = 6) in vec4 iHalf;
layout(location = 7) in vec4 iHue;
uniform mat4 uVP;
uniform vec4 uRight, uUp;
out vec2 vQ;
flat out vec4 vHue;
flat out vec2 vHow;
void main() {
  // Flames stand up; everything else faces you.
  vec3 up = iHue.w > 0.5 && iHue.w < 1.5 ? vec3(0.0, 1.0, 0.0) : uUp.xyz;
  vQ = aCorner.xy; vHue = iHue; vHow = vec2(iHalf.z, iHalf.w);
  gl_Position = uVP * vec4(iP + uRight.xyz * aCorner.x * iHalf.x + up * aCorner.y * iHalf.y, 1.0);
}
