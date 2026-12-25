in vec2 vQ;
flat in vec4 vHue;
flat in vec2 vHow;
out vec4 o;
void main() { o = vec4(vHue.rgb * smoothstep(1.0, 0.0, length(vQ)) * vHow.y, 0.0); }
