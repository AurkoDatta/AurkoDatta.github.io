import * as THREE from 'three';
import { readColor, type Rgb } from '../theme';
import { PointerForce, type Splat } from './pointer';
import { TextTexture } from './textTexture';
import vertexShader from './shaders/fullscreen.vert.glsl?raw';
import advectFrag from './shaders/advect.frag.glsl?raw';
import splatFrag from './shaders/splat.frag.glsl?raw';
import divergenceFrag from './shaders/divergence.frag.glsl?raw';
import pressureFrag from './shaders/pressure.frag.glsl?raw';
import gradientFrag from './shaders/gradient.frag.glsl?raw';
import displaceFrag from './shaders/displace.frag.glsl?raw';
import compositeFrag from './shaders/composite.frag.glsl?raw';
import blurFrag from './shaders/blur.frag.glsl?raw';

const SIM_HEIGHT = 192;
const FIELD_HEIGHT = 384; // displacement and dye
const PRESSURE_ITERATIONS = 18;
const VELOCITY_DAMPING = 2.0; // 1/s
const SPRING = 3.6; // 1/s, how fast letters return to rest
const DYE_FADE = 0.28; // 1/s, loose ink soaking into the paper
const AMBIENT = 0.002;
const MAX_DISPLACEMENT = 0.06; // viewport heights
const INTRO_SECONDS = 2.0;
const MAX_DPR = 2;
const BLUR_PASSES = 3;
export const MAX_LENSES = 14;

interface Options {
  canvas: HTMLCanvasElement;
  /** Heading whose `[data-word]` children are drawn into the fluid. */
  source: HTMLElement;
  /** Called once, after the first frame is on screen. */
  onReady?: () => void;
  /** Called every frame before the simulation steps. */
  onFrame?: (dt: number) => void;
}

/** A pair of render targets for passes that read their own previous output. */
class Swap {
  read: THREE.WebGLRenderTarget;
  write: THREE.WebGLRenderTarget;

  constructor(width: number, height: number) {
    this.read = createTarget(width, height);
    this.write = createTarget(width, height);
  }

  swap(): void {
    const t = this.read;
    this.read = this.write;
    this.write = t;
  }

  dispose(): void {
    this.read.dispose();
    this.write.dispose();
  }
}

function createTarget(width: number, height: number): THREE.WebGLRenderTarget {
  return new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    wrapS: THREE.ClampToEdgeWrapping,
    wrapT: THREE.ClampToEdgeWrapping,
    depthBuffer: false,
    stencilBuffer: false,
  });
}

/** Reads a colour token as raw sRGB, so the canvas matches the CSS exactly. */
function readToken(name: string, into: THREE.Vector3): THREE.Vector3 {
  return into.fromArray(readColor(name));
}

/**
 * The page's ink, rendered through a 2D incompressible fluid.
 *
 * Each frame: advect velocity, add impulses, project to divergence-free
 * (Jacobi pressure solve), advect the displacement field with a restoring
 * spring, advect the dye, then draw the name through the displacement with the
 * dye and the cursor's drop on top. All fields are in screen space and are
 * shifted with the page as it scrolls, so ink stays where it was put.
 */
export class FluidType {
  /** The drop that follows the cursor: client pixels, radius in viewport heights. */
  readonly drop: { x: number; y: number; radius: number; color: Rgb } = { x: 0, y: 0, radius: 0, color: [0, 0, 0] };
  /** How strongly thin dye tints the paper, 0..1. */
  wash = 0.7;
  /** Glass lenses to draw: x, y in client pixels and radius in pixels, three numbers each. */
  readonly lenses = new Float32Array(MAX_LENSES * 3);
  lensCount = 0;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly quad: THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial>;
  private readonly text: TextTexture;
  private readonly pointer = new PointerForce(() => this.size());
  private readonly resizeObserver: ResizeObserver;

  private readonly advect: THREE.RawShaderMaterial;
  private readonly splat: THREE.RawShaderMaterial;
  private readonly divergence: THREE.RawShaderMaterial;
  private readonly pressure: THREE.RawShaderMaterial;
  private readonly gradient: THREE.RawShaderMaterial;
  private readonly displace: THREE.RawShaderMaterial;
  private readonly composite: THREE.RawShaderMaterial;
  private readonly blur: THREE.RawShaderMaterial;

  private velocity!: Swap;
  private pressureField!: Swap;
  private displacement!: Swap;
  private dye!: Swap;
  private divergenceField!: THREE.WebGLRenderTarget;
  /** Blurred letter coverage: the thickness of the glass. */
  private heightField: Swap | null = null;

  private width = 0;
  private height = 0;
  private aspect = 1;
  private frame = 0;
  private lastTime = 0;
  private lastScroll = 0;
  private elapsed = 0;
  private running = false;
  private ready = false;
  private needsResize = true;

  constructor(private readonly options: Options) {
    this.renderer = new THREE.WebGLRenderer({
      canvas: options.canvas,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    const ext = this.renderer.extensions;
    if (!ext.has('EXT_color_buffer_float') && !ext.has('EXT_color_buffer_half_float')) {
      this.renderer.dispose();
      this.pointer.dispose();
      throw new Error('Float render targets unavailable');
    }
    this.renderer.autoClear = false;

    // One triangle that covers the screen; every pass is a fragment shader on it.
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));

    const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
      new THREE.RawShaderMaterial({
        glslVersion: THREE.GLSL3,
        vertexShader,
        fragmentShader,
        uniforms,
        depthTest: false,
        depthWrite: false,
      });

    this.advect = material(advectFrag, {
      uVelocity: { value: null },
      uSource: { value: null },
      uShift: { value: new THREE.Vector2() },
      uDt: { value: 0 },
      uDecay: { value: 1 },
      uAspect: { value: 1 },
      uTime: { value: 0 },
      uAmbient: { value: 0 },
    });
    this.splat = material(splatFrag, {
      uTarget: { value: null },
      uPoint: { value: new THREE.Vector2() },
      uValue: { value: new THREE.Vector4() },
      uSwirl: { value: 0 },
      uRadius: { value: 0.1 },
      uAspect: { value: 1 },
      uMaxDensity: { value: 1.4 },
    });
    this.divergence = material(divergenceFrag, {
      uVelocity: { value: null },
      uTexel: { value: new THREE.Vector2() },
    });
    this.pressure = material(pressureFrag, {
      uPressure: { value: null },
      uDivergence: { value: null },
      uTexel: { value: new THREE.Vector2() },
    });
    this.gradient = material(gradientFrag, {
      uVelocity: { value: null },
      uPressure: { value: null },
      uTexel: { value: new THREE.Vector2() },
    });
    this.displace = material(displaceFrag, {
      uDisplacement: { value: null },
      uVelocity: { value: null },
      uShift: { value: new THREE.Vector2() },
      uDt: { value: 0 },
      uDecay: { value: 1 },
      uAspect: { value: 1 },
      uMax: { value: MAX_DISPLACEMENT },
    });

    this.blur = material(blurFrag, {
      uSource: { value: null },
      uStep: { value: new THREE.Vector2() },
    });

    this.text = new TextTexture(options.source);
    this.composite = material(compositeFrag, {
      uText: { value: this.text.texture },
      uHeight: { value: null },
      uDisplacement: { value: null },
      uDye: { value: null },
      uDispTexel: { value: new THREE.Vector2() },
      uHeightTexel: { value: new THREE.Vector2() },
      uAspect: { value: 1 },
      uTime: { value: 0 },
      uIntro: { value: 0 },
      uScroll: { value: 0 },
      uPixel: { value: 0.001 },
      uBlob: { value: new THREE.Vector3() },
      uBlobColor: { value: new THREE.Vector3() },
      uLens: { value: Array.from({ length: MAX_LENSES }, () => new THREE.Vector3()) },
      uLensCount: { value: 0 },
      uWash: { value: 0.7 },
      uPaper: { value: readToken('--paper', new THREE.Vector3()) },
      uA: { value: readToken('--rust', new THREE.Vector3()) },
      uB: { value: readToken('--indigo', new THREE.Vector3()) },
      uC: { value: readToken('--brass', new THREE.Vector3()) },
    });

    this.quad = new THREE.Mesh(geometry, this.composite);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);

    this.resizeObserver = new ResizeObserver(this.invalidate);
    this.resizeObserver.observe(options.source);
    window.addEventListener('resize', this.invalidate);
    document.addEventListener('visibilitychange', this.onVisibility);

    this.seedIntro();
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    this.lastScroll = window.scrollY;
    this.frame = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frame);
  }

  /** Push the fluid at a point in client pixels. Force is in viewport heights per second. */
  impulse(clientX: number, clientY: number, fx: number, fy: number, radius = 0.1): void {
    this.pointer.push({ ...this.toUv(clientX, clientY), fx, fy, radius });
  }

  /** Spin the fluid around a point in client pixels. */
  swirl(clientX: number, clientY: number, strength: number, radius = 0.12): void {
    this.pointer.push({ ...this.toUv(clientX, clientY), fx: 0, fy: 0, radius, swirl: strength });
  }

  /** Put loose ink of a given pigment into the fluid at a point in client pixels. */
  ink(clientX: number, clientY: number, amount: number, radius: number, color: Rgb): void {
    this.pointer.push({ ...this.toUv(clientX, clientY), fx: amount, fy: 0, radius, target: 'dye', color });
  }

  dispose(): void {
    this.stop();
    document.removeEventListener('visibilitychange', this.onVisibility);
    window.removeEventListener('resize', this.invalidate);
    this.resizeObserver.disconnect();
    this.pointer.dispose();
    this.text.dispose();
    this.velocity?.dispose();
    this.pressureField?.dispose();
    this.displacement?.dispose();
    this.dye?.dispose();
    this.divergenceField?.dispose();
    this.heightField?.dispose();
    for (const m of [
      this.blur,
      this.advect,
      this.splat,
      this.divergence,
      this.pressure,
      this.gradient,
      this.displace,
      this.composite,
    ]) {
      m.dispose();
    }
    this.quad.geometry.dispose();
    this.renderer.dispose();
  }

  private toUv(clientX: number, clientY: number): { x: number; y: number } {
    const { width, height } = this.size();
    return { x: clientX / width, y: 1 - clientY / height };
  }

  /**
   * The canvas's own box, not the window: on a phone the window's height
   * changes every time the browser toolbar slides, and the canvas does not.
   */
  private size(): { width: number; height: number } {
    const { clientWidth, clientHeight } = this.options.canvas;
    return { width: clientWidth || window.innerWidth, height: clientHeight || window.innerHeight };
  }

  /** A few slow opposing swirls, so the name is still drifting as it resolves. */
  private seedIntro(): void {
    const swirls: Splat[] = [
      { x: 0.3, y: 0.56, fx: 0.04, fy: 0.02, radius: 0.22 },
      { x: 0.7, y: 0.46, fx: -0.04, fy: -0.015, radius: 0.22 },
      { x: 0.5, y: 0.34, fx: 0.01, fy: 0.03, radius: 0.18 },
    ];
    for (const s of swirls) this.pointer.push(s);
  }

  private readonly invalidate = (): void => {
    this.needsResize = true;
  };

  private readonly onVisibility = (): void => {
    if (document.hidden) {
      cancelAnimationFrame(this.frame);
    } else if (this.running) {
      this.lastTime = performance.now();
      this.frame = requestAnimationFrame(this.tick);
    }
  };

  private resize(): void {
    this.needsResize = false;
    const { width, height } = this.size();
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    this.text.draw(width, height, dpr);
    this.buildHeight(width, height, dpr);
    if (width === this.width && height === this.height) return;

    this.width = width;
    this.height = height;
    this.aspect = width / height;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);

    const simW = Math.max(2, Math.round(SIM_HEIGHT * this.aspect));
    const fieldW = Math.max(2, Math.round(FIELD_HEIGHT * this.aspect));

    // The fields are transient, so a resize simply starts them from rest.
    this.velocity?.dispose();
    this.pressureField?.dispose();
    this.displacement?.dispose();
    this.dye?.dispose();
    this.divergenceField?.dispose();
    this.velocity = new Swap(simW, SIM_HEIGHT);
    this.pressureField = new Swap(simW, SIM_HEIGHT);
    this.divergenceField = createTarget(simW, SIM_HEIGHT);
    this.displacement = new Swap(fieldW, FIELD_HEIGHT);
    this.dye = new Swap(fieldW, FIELD_HEIGHT);

    const texel = new THREE.Vector2(1 / simW, 1 / SIM_HEIGHT);
    this.divergence.uniforms.uTexel.value.copy(texel);
    this.pressure.uniforms.uTexel.value.copy(texel);
    this.gradient.uniforms.uTexel.value.copy(texel);
    this.composite.uniforms.uDispTexel.value.set(1 / fieldW, 1 / FIELD_HEIGHT);
    this.composite.uniforms.uPixel.value = 1 / (height * dpr);
    for (const m of [this.advect, this.splat, this.displace, this.composite]) {
      m.uniforms.uAspect.value = this.aspect;
    }
    // Displacement is measured in viewport heights; on a tall narrow screen the
    // letters are small relative to that, so allow proportionally less.
    this.displace.uniforms.uMax.value = MAX_DISPLACEMENT * Math.min(1, this.aspect * 0.8);
  }

  /**
   * Blurs the letters' coverage into a smooth height field at half resolution.
   * Wider blur for bigger type, so the bevel stays in proportion to the stroke.
   */
  private buildHeight(width: number, height: number, dpr: number): void {
    const w = Math.max(2, Math.round((width * dpr) / 2));
    const h = Math.max(2, Math.round((height * dpr) / 2));
    if (!this.heightField || this.heightField.read.width !== w || this.heightField.read.height !== h) {
      this.heightField?.dispose();
      this.heightField = new Swap(w, h);
    }
    const field = this.heightField;
    const fontPx = parseFloat(getComputedStyle(this.options.source).fontSize) || 100;
    const base = Math.max(0.6, fontPx * dpr * 0.5 * 0.0042);

    let source: THREE.Texture = this.text.texture;
    for (let i = 0; i < BLUR_PASSES; i++) {
      const step = base * (i + 1);
      for (const [x, y] of [
        [step / w, 0],
        [0, step / h],
      ]) {
        this.blur.uniforms.uSource.value = source;
        this.blur.uniforms.uStep.value.set(x, y);
        this.pass(this.blur, field.write);
        field.swap();
        source = field.read.texture;
      }
    }
    this.composite.uniforms.uHeight.value = field.read.texture;
    this.composite.uniforms.uHeightTexel.value.set(1 / w, 1 / h);
  }

  private pass(material: THREE.RawShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    this.frame = requestAnimationFrame(this.tick);

    const dt = Math.min((now - this.lastTime) / 1000, 1 / 30);
    this.lastTime = now;
    this.elapsed += dt;

    if (this.needsResize) this.resize();
    this.options.onFrame?.(dt);
    this.step(dt);

    if (!this.ready) {
      this.ready = true;
      this.options.onReady?.();
    }
  };

  private step(dt: number): void {
    const { velocity, pressureField, displacement, dye, divergenceField } = this;

    // The page moved under the canvas; move the fields with it.
    const scroll = window.scrollY;
    const shift = (scroll - this.lastScroll) / this.height;
    this.lastScroll = scroll;
    this.advect.uniforms.uShift.value.set(0, shift);
    this.displace.uniforms.uShift.value.set(0, shift);

    // 1. Carry the velocity field along itself.
    this.advect.uniforms.uVelocity.value = velocity.read.texture;
    this.advect.uniforms.uSource.value = velocity.read.texture;
    this.advect.uniforms.uDt.value = dt;
    this.advect.uniforms.uDecay.value = Math.exp(-VELOCITY_DAMPING * dt);
    this.advect.uniforms.uTime.value = this.elapsed;
    this.advect.uniforms.uAmbient.value = AMBIENT;
    this.pass(this.advect, velocity.write);
    velocity.swap();

    // 2. Impulses, vortices and ink queued since the last frame.
    for (const s of this.pointer.drain()) {
      const field = s.target === 'dye' ? dye : velocity;
      this.splat.uniforms.uTarget.value = field.read.texture;
      this.splat.uniforms.uPoint.value.set(s.x, s.y);
      if (s.target === 'dye') {
        const [r, g, b] = s.color ?? [0, 0, 0];
        this.splat.uniforms.uValue.value.set(r * s.fx, g * s.fx, b * s.fx, s.fx);
      } else {
        this.splat.uniforms.uValue.value.set(s.fx, s.fy, 0, 0);
      }
      this.splat.uniforms.uSwirl.value = s.swirl ?? 0;
      this.splat.uniforms.uRadius.value = s.radius;
      this.splat.uniforms.uMaxDensity.value = s.target === 'dye' ? 1.4 : 1e6;
      this.pass(this.splat, field.write);
      field.swap();
    }

    // 3. Make it incompressible: solve for pressure, subtract its gradient.
    this.divergence.uniforms.uVelocity.value = velocity.read.texture;
    this.pass(this.divergence, divergenceField);

    this.pressure.uniforms.uDivergence.value = divergenceField.texture;
    for (let i = 0; i < PRESSURE_ITERATIONS; i++) {
      this.pressure.uniforms.uPressure.value = pressureField.read.texture;
      this.pass(this.pressure, pressureField.write);
      pressureField.swap();
    }

    this.gradient.uniforms.uVelocity.value = velocity.read.texture;
    this.gradient.uniforms.uPressure.value = pressureField.read.texture;
    this.pass(this.gradient, velocity.write);
    velocity.swap();

    // 4. Let the flow drag the letters; the spring pulls them home.
    this.displace.uniforms.uDisplacement.value = displacement.read.texture;
    this.displace.uniforms.uVelocity.value = velocity.read.texture;
    this.displace.uniforms.uDt.value = dt;
    this.displace.uniforms.uDecay.value = Math.exp(-SPRING * dt);
    this.pass(this.displace, displacement.write);
    displacement.swap();

    // 5. Carry the loose ink.
    this.advect.uniforms.uVelocity.value = velocity.read.texture;
    this.advect.uniforms.uSource.value = dye.read.texture;
    this.advect.uniforms.uDecay.value = Math.exp(-DYE_FADE * dt);
    this.advect.uniforms.uAmbient.value = 0;
    this.pass(this.advect, dye.write);
    dye.swap();

    // 6. Draw.
    const t = Math.min(this.elapsed / INTRO_SECONDS, 1);
    const u = this.composite.uniforms;
    u.uIntro.value = 1 - Math.pow(1 - t, 3);
    u.uTime.value = this.elapsed;
    u.uScroll.value = scroll / this.height;
    u.uDisplacement.value = displacement.read.texture;
    u.uDye.value = dye.read.texture;
    u.uBlob.value.set(this.drop.x / this.width, 1 - this.drop.y / this.height, this.drop.radius);
    u.uBlobColor.value.fromArray(this.drop.color);
    u.uWash.value = this.wash;
    u.uLensCount.value = this.lensCount;
    for (let i = 0; i < this.lensCount; i++) {
      (u.uLens.value as THREE.Vector3[])[i].set(
        this.lenses[i * 3] / this.width,
        1 - this.lenses[i * 3 + 1] / this.height,
        this.lenses[i * 3 + 2] / this.height,
      );
    }
    this.pass(this.composite, null);
  }
}
