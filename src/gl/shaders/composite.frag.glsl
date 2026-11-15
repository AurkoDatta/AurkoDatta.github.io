// Final image.
//
// Backdrop: paper, a slow field of colour drifting across it, and the loose
// ink carried by the fluid.
//
// The name is glass lying on that backdrop. Its thickness comes from a blurred
// copy of the letters; the slope of that thickness is the surface normal, which
// bends the backdrop seen through it (a little differently for red, green and
// blue, so edges split into colour), catches a highlight, and darkens the rim.
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uText;         // letters: premultiplied tint, coverage in a
uniform sampler2D uHeight;       // blurred coverage
uniform sampler2D uDisplacement;
uniform sampler2D uDye;
uniform vec2 uDispTexel;
uniform vec2 uHeightTexel;
uniform float uAspect;
uniform float uTime;
uniform float uIntro;
uniform float uScroll;   // page scroll, in viewport heights
uniform float uPixel;    // one device pixel, in viewport heights
uniform float uWash;     // how strongly thin dye tints the paper
uniform vec3 uBlob;      // xy: centre in uv, z: radius in viewport heights
uniform vec3 uBlobColor;
uniform vec3 uPaper;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
uniform vec3 uLens[14];  // xy: centre in uv, z: radius in viewport heights
uniform int uLensCount;

const float BEVEL = 15.0;
const float REFRACTION = 0.06;
const float DISPERSION = 0.35;
// The letters follow the fluid less than the paper does, so they stay legible.
const float LETTER_DRIFT = 0.5;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 flow(vec2 p, float t) {
  float a = p.x * 2.1 + t * 0.31;
  float b = p.y * 2.7 - t * 0.23;
  float c = p.x * 4.3 + p.y * 3.1 - t * 0.4;
  float dx = 2.1 * cos(a) * cos(b) + 2.15 * cos(c);
  float dy = -2.7 * sin(a) * sin(b) + 1.55 * cos(c);
  return vec2(dy, -dx);
}

// Drifting colour: three inks blended by slow, warped sine fields.
// rgb is the colour, a is how much of it there is at this point.
vec4 aurora(vec2 p, float t) {
  vec2 q = p + 0.4 * vec2(sin(p.y * 1.3 + t * 0.19), cos(p.x * 1.1 - t * 0.16));
  float f1 = 0.5 + 0.5 * sin(q.x * 1.25 + q.y * 0.6 + t * 0.23);
  float f2 = 0.5 + 0.5 * sin(q.y * 1.6 - q.x * 0.8 - t * 0.17 + 1.7);
  float f3 = 0.5 + 0.5 * sin((q.x + q.y) * 0.9 + t * 0.11 + 4.1);
  vec3 c = mix(uB, uA, f1);
  c = mix(c, uC, f2 * f2 * 0.9);
  return vec4(c, smoothstep(0.2, 0.95, f3 * (0.55 + 0.45 * f2)));
}

// Everything that lies under the glass, at a screen position.
vec3 backdrop(vec2 uv) {
  vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
  vec2 d = texture(uDisplacement, uv).xy;
  // The colour field scrolls slower than the page, and the fluid stirs it.
  vec4 au = aurora(p - d * 3.5 + vec2(uScroll * 0.37, -uScroll * 0.45), uTime);
  vec3 col = mix(uPaper, au.rgb, au.a * 0.26);

  vec4 dye = texture(uDye, uv);
  vec3 pigment = dye.rgb / max(dye.a, 1e-4);
  float wash = smoothstep(0.01, 0.55, dye.a) * uWash;
  float solid = smoothstep(0.7, 1.05, dye.a);
  col = mix(col, col * mix(vec3(1.0), pigment, 0.9), wash);
  col = mix(col, pigment, solid * 0.92);
  return col;
}

// The text textures cover the first screen of the page; scroll slides them.
vec2 textUv(vec2 uv) {
  return vec2(uv.x, uv.y - uScroll);
}

float inside(vec2 t) {
  vec2 s = step(vec2(0.0), t) * step(t, vec2(1.0));
  return s.x * s.y;
}

vec4 letters(vec2 uv) {
  vec2 t = textUv(uv);
  return texture(uText, t) * inside(t);
}

float thickness(vec2 uv) {
  vec2 t = textUv(uv);
  return texture(uHeight, t).r * inside(t);
}

float surface(vec2 uv) {
  return length(texture(uDisplacement, uv).xy);
}

void main() {
  vec2 aspect = vec2(1.0 / uAspect, 1.0);
  vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);

  vec3 col = backdrop(vUv);

  if (uScroll < 1.25) {
    vec2 d = texture(uDisplacement, vUv).xy;
    // Intro: the letters start adrift and are drawn home as uIntro goes 0 -> 1.
    float q = 1.0 - uIntro;
    d += flow(p * 1.3 + 3.7, uTime * 0.2) * 0.05 * q * q;
    vec2 at = vUv - d * aspect * LETTER_DRIFT;

    float reveal = smoothstep(0.0, 0.4, uIntro * 2.4 - length(p) * 1.1);
    vec4 body = letters(at) * reveal;
    float h = thickness(at) * reveal;

    // Soft shadow the glass casts on the paper, down and to the right.
    float shade = thickness(at + vec2(-0.004, 0.009) * aspect) * reveal;
    col *= mix(vec3(1.0), vec3(0.72, 0.69, 0.64), shade * (1.0 - body.a) * 0.8);

    if (body.a > 0.002) {
      vec2 e = uHeightTexel * 2.0;
      vec2 slope = vec2(
        thickness(at + vec2(e.x, 0.0)) - thickness(at - vec2(e.x, 0.0)),
        thickness(at + vec2(0.0, e.y)) - thickness(at - vec2(0.0, e.y))
      ) * reveal;
      vec3 n = normalize(vec3(-slope * BEVEL, 1.0));
      float rim = 1.0 - smoothstep(0.35, 0.92, h); // 1 at the edge, 0 deep inside
      float steep = 1.0 - n.z;                     // how far the surface tips away

      // Refraction with dispersion: each channel is bent a little differently,
      // so the backdrop splits into colour along the bevel.
      vec2 bend = n.xy * REFRACTION * aspect;
      vec3 seen = vec3(
        backdrop(vUv + bend * (1.0 - DISPERSION)).r,
        backdrop(vUv + bend).g,
        backdrop(vUv + bend * (1.0 + DISPERSION)).b
      );

      // The glass itself is coloured: the drifting inks at full strength, pulled
      // toward each word's own ink, flowing inside the letters.
      vec2 gp = p * 0.9 + n.xy * 0.45 - d * 3.0;
      vec3 inner = aurora(gp + vec2(0.0, uScroll * 0.3), uTime * 1.6 + 3.0).rgb;
      vec3 tint = body.rgb / body.a;
      inner = mix(inner, tint, 0.62);
      // Smoked glass: mostly its own deep colour, with the backdrop showing
      // through and tinted by it.
      vec3 glass = mix(seen * mix(vec3(1.0), tint, 0.75), inner, 0.72);
      float luma = dot(glass, vec3(0.2126, 0.7152, 0.0722));
      glass = mix(vec3(luma), glass, 1.12);

      // Lit from the upper left. The face toward the light catches a bright
      // band and a sharp glint; the face away from it falls into shade.
      vec3 key = normalize(vec3(-0.55, 0.65, 0.52));
      float facing = dot(n.xy, key.xy);
      float spec = pow(max(dot(n, normalize(key + vec3(0.0, 0.0, 1.0))), 0.0), 48.0);
      glass *= 1.0 - 0.5 * max(-facing, 0.0) * rim;
      glass += vec3(1.0, 0.97, 0.9) * max(facing, 0.0) * rim * 0.26;
      glass += vec3(1.0, 0.98, 0.94) * spec * 0.9;
      // Light leaving the far bevel picks up the brass.
      glass += uC * pow(max(-facing, 0.0), 2.0) * rim * 0.35;
      glass += pow(steep, 2.0) * 0.08;
      // Glass is darkest right at its edge, which also keeps the outline crisp.
      glass *= 1.0 - 0.3 * pow(rim, 3.0);

      col = mix(col, glass, body.a);
    }
  }

  // Glass lenses: free-floating discs driven by a physics simulation on the
  // page. Each is a convex lens: flat in the middle, bending the backdrop
  // sharply toward its rim, where the colours separate.
  for (int i = 0; i < 14; i++) {
    if (i >= uLensCount) break;
    vec3 lens = uLens[i];
    vec2 lp = (vUv - lens.xy) * vec2(uAspect, 1.0);
    float dist = length(lp);
    if (dist > lens.z * 1.6) continue;

    // Contact shadow, offset down and right.
    float shadow = smoothstep(lens.z * 1.3, lens.z * 0.75, length(lp - vec2(0.004, -0.011)));
    float cover = smoothstep(lens.z + uPixel, lens.z - uPixel, dist);
    col *= 1.0 - 0.2 * shadow * (1.0 - cover);

    if (cover > 0.0) {
      float t = dist / lens.z;
      vec2 dir = lp / max(dist, 1e-5);
      float curve = pow(t, 3.2);
      vec2 bend = -dir * curve * lens.z * 0.7 * aspect;
      vec3 seen = vec3(
        backdrop(vUv + bend * (1.0 - DISPERSION)).r,
        backdrop(vUv + bend).g,
        backdrop(vUv + bend * (1.0 + DISPERSION)).b
      );

      int which = i - (i / 3) * 3;
      vec3 tint = which == 0 ? uB : (which == 1 ? uA : uC);
      vec3 inner = aurora(p * 1.1 + dir * curve * 0.5 + float(i), uTime * 1.3).rgb;
      vec3 glass = mix(seen * mix(vec3(1.0), tint, 0.3), mix(inner, tint, 0.5), 0.2 + 0.25 * curve);

      vec3 n = normalize(vec3(dir * curve * 1.6, 1.0));
      vec3 key = normalize(vec3(-0.55, 0.65, 0.52));
      float facing = dot(dir, key.xy) * curve;
      float spec = pow(max(dot(n, normalize(key + vec3(0.0, 0.0, 1.0))), 0.0), 60.0);
      glass *= 1.0 - 0.42 * max(-facing, 0.0);
      glass += vec3(1.0, 0.97, 0.9) * max(facing, 0.0) * 0.34;
      glass += spec * 0.6;
      // A soft window reflection high on the lens.
      vec2 wp = lp / lens.z - vec2(-0.34, 0.4);
      glass += smoothstep(0.3, 0.0, length(wp * vec2(1.0, 1.7))) * 0.22;
      glass *= 1.0 - 0.38 * pow(t, 9.0);

      col = mix(col, glass, cover);
    }
  }

  // The moving fluid has a surface too: light it faintly.
  float sx = surface(vUv + vec2(uDispTexel.x, 0.0)) - surface(vUv - vec2(uDispTexel.x, 0.0));
  float sy = surface(vUv + vec2(0.0, uDispTexel.y)) - surface(vUv - vec2(0.0, uDispTexel.y));
  vec3 sn = normalize(vec3(-sx, -sy, 0.0035));
  vec3 light = normalize(vec3(-0.45, 0.6, 0.66));
  float wet = smoothstep(0.001, 0.015, surface(vUv)) * uIntro;
  col += (dot(sn, light) - light.z) * 0.05 * wet;

  // The drop on the cursor: a bead of ink, darker at its edge, with a glint.
  if (uBlob.z > 0.0) {
    vec2 bp = (vUv - uBlob.xy) * vec2(uAspect, 1.0);
    float ang = atan(bp.y, bp.x);
    float r = uBlob.z * (1.0 + 0.07 * sin(ang * 3.0 + uTime * 2.3) + 0.04 * sin(ang * 5.0 - uTime * 1.7));
    float dist = length(bp);
    float drop = smoothstep(r + uPixel, r - uPixel, dist);
    float edge = smoothstep(r * 0.35, r, dist);
    vec3 bead = uBlobColor * (1.08 - 0.3 * edge);
    float glint = smoothstep(uBlob.z * 0.3, 0.0, length(bp - vec2(-0.3, 0.34) * uBlob.z));
    col = mix(col, bead, drop * 0.94);
    col = mix(col, vec3(1.0), drop * glint * 0.6);
  }

  // Paper tooth.
  col += (hash(gl_FragCoord.xy * 0.73 + 11.0) - 0.5) * 0.022;

  outColor = vec4(col, 1.0);
}
