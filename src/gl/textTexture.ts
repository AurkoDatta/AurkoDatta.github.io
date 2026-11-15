import * as THREE from 'three';

/** Canvas fonts take width as a keyword; CSS reports it as a percentage. */
function stretchKeyword(value: string): string {
  const pct = parseFloat(value);
  if (!Number.isFinite(pct)) return 'normal';
  if (pct >= 125) return 'expanded';
  if (pct >= 112.5) return 'semi-expanded';
  if (pct <= 75) return 'condensed';
  if (pct <= 87.5) return 'semi-condensed';
  return 'normal';
}

/**
 * Rasterises the words of a DOM heading into an alpha texture covering the first
 * screen of the page, at the exact position and metrics the browser laid them
 * out with, so the WebGL
 * type sits directly underneath the real (transparent) DOM text.
 */
export class TextTexture {
  readonly texture: THREE.CanvasTexture;
  private readonly canvas = document.createElement('canvas');
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private readonly source: HTMLElement) {
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('2D canvas unavailable');
    this.ctx = ctx;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    // Keep colour multiplied by coverage, so filtered edges stay the right hue.
    this.texture.premultiplyAlpha = true;
  }

  draw(width: number, height: number, dpr: number): void {
    const { canvas, ctx } = this;
    const w = Math.max(1, Math.round(width * dpr));
    const h = Math.max(1, Math.round(height * dpr));
    // GPU texture storage is immutable once allocated, so a new size needs a
    // fresh upload rather than an update in place.
    if (w !== canvas.width || h !== canvas.height) this.texture.dispose();
    canvas.width = w;
    canvas.height = h;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';

    const words = this.source.querySelectorAll<HTMLElement>('[data-word]');
    for (const word of words) {
      const style = getComputedStyle(word);
      const rect = word.getBoundingClientRect();
      ctx.font = `${style.fontStyle} ${style.fontWeight} ${stretchKeyword(style.fontStretch)} ${style.fontSize} ${style.fontFamily}`;
      // The DOM copy is transparent while the canvas draws it, so the colour
      // comes from a token named on the element rather than its computed colour.
      const token = word.dataset.color;
      ctx.fillStyle = token ? getComputedStyle(document.documentElement).getPropertyValue(token).trim() : style.color;
      if ('letterSpacing' in ctx) ctx.letterSpacing = style.letterSpacing;

      // The box is one line tall (its height is the line-height); the font's
      // ascent + descent is centred in it, which gives the baseline.
      const raw = word.textContent ?? '';
      const text = style.textTransform === 'uppercase' ? raw.toUpperCase() : raw;
      const m = ctx.measureText(text);
      const top = rect.top + window.scrollY; // texture is in page coordinates
      const baseline =
        top + (rect.height - (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent)) / 2 + m.fontBoundingBoxAscent;
      ctx.fillText(text, rect.left, baseline);
    }

    this.texture.needsUpdate = true;
  }

  dispose(): void {
    this.texture.dispose();
  }
}
