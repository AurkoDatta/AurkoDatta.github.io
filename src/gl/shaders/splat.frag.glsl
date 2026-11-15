// Adds a Gaussian blot to a field. For velocity (xy): a straight push and/or a
// vortex around the point. For dye (rgba): premultiplied pigment and density.
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uTarget;
uniform vec2 uPoint;
uniform vec4 uValue;
uniform float uSwirl;
uniform float uRadius;
uniform float uAspect;
uniform float uMaxDensity;

void main() {
  vec2 d = (vUv - uPoint) * vec2(uAspect, 1.0);
  float len = length(d);
  float falloff = exp(-len * len / (uRadius * uRadius));

  // Tangential, so it is divergence-free and survives the pressure projection.
  vec2 tangent = vec2(-d.y, d.x) / (len + 1e-4) * smoothstep(0.0, uRadius * 0.35, len);

  vec4 value = texture(uTarget, vUv);
  value += vec4(uValue.xy + tangent * uSwirl, uValue.zw) * falloff;

  // Dye only: cap density while keeping the pigment's hue.
  value /= max(value.a / uMaxDensity, 1.0);

  outColor = value;
}
