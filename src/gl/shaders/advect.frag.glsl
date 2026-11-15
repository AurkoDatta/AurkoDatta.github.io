// Semi-Lagrangian advection of a field through the velocity field, with decay.
// Used for velocity itself (plus a slow divergence-free ambient current) and
// for the dye, which is premultiplied pigment colour in rgb and density in a. uShift moves the field with the page when it scrolls.
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uVelocity;
uniform sampler2D uSource;
uniform vec2 uShift;
uniform float uDt;
uniform float uDecay;
uniform float uAspect;
uniform float uTime;
uniform float uAmbient;

// Curl of the potential psi = sin(a)cos(b) + 0.5 sin(c).
vec2 flow(vec2 p, float t) {
  float a = p.x * 2.1 + t * 0.31;
  float b = p.y * 2.7 - t * 0.23;
  float c = p.x * 4.3 + p.y * 3.1 - t * 0.4;
  float dx = 2.1 * cos(a) * cos(b) + 2.15 * cos(c);
  float dy = -2.7 * sin(a) * sin(b) + 1.55 * cos(c);
  return vec2(dy, -dx);
}

void main() {
  vec2 aspect = vec2(1.0 / uAspect, 1.0);
  vec2 v = texture(uVelocity, vUv).xy;
  vec2 coord = vUv - uDt * v * aspect - uShift;

  vec2 inside = step(vec2(0.0), coord) * step(coord, vec2(1.0));
  vec4 value = texture(uSource, coord) * uDecay * inside.x * inside.y;

  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
  value.xy += flow(p, uTime) * uAmbient * uDt;

  outColor = value;
}
