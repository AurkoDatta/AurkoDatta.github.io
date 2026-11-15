// One direction of a separable Gaussian blur over coverage. Blurring the
// letters' coverage gives a smooth height field: the thickness of the glass.
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uSource;
uniform vec2 uStep;

void main() {
  float v = texture(uSource, vUv).a * 0.2270270270;
  v += (texture(uSource, vUv + uStep * 1.0).a + texture(uSource, vUv - uStep * 1.0).a) * 0.1945945946;
  v += (texture(uSource, vUv + uStep * 2.0).a + texture(uSource, vUv - uStep * 2.0).a) * 0.1216216216;
  v += (texture(uSource, vUv + uStep * 3.0).a + texture(uSource, vUv - uStep * 3.0).a) * 0.0540540541;
  v += (texture(uSource, vUv + uStep * 4.0).a + texture(uSource, vUv - uStep * 4.0).a) * 0.0162162162;
  outColor = vec4(v);
}
