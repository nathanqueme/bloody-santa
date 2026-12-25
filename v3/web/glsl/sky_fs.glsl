in vec2 vUV;
out vec4 o;
// Nothing but the hall: where nothing is drawn it is dark.
void main() { o = vec4(vec3(0.010, 0.006, 0.006) + 0.03 * uHouse * vec3(1.0, 0.6, 0.35), 1.0); }
