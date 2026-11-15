// Displacement field D: how far the material at this pixel has been carried
// from its rest position. Solves dD/dt + v.grad(D) = v - kD, so the fluid drags
// the letters along and a spring pulls them back to where they belong.
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uDisplacement;
uniform sampler2D uVelocity;
uniform vec2 uShift;
uniform float uDt;
uniform float uDecay;
uniform float uAspect;
uniform float uMax;

void main() {
  vec2 aspect = vec2(1.0 / uAspect, 1.0);
  vec2 v = texture(uVelocity, vUv).xy;
  vec2 coord = vUv - uDt * v * aspect - uShift;

  vec2 inside = step(vec2(0.0), coord) * step(coord, vec2(1.0));
  vec2 d = texture(uDisplacement, coord).xy * inside.x * inside.y + v * uDt;
  d *= uDecay;

  float len = length(d);
  if (len > uMax) d *= uMax / len;

  outColor = vec4(d, 0.0, 1.0);
}
