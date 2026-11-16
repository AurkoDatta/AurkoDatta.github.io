export interface Splat {
  /** Position in UV space, origin bottom-left. */
  x: number;
  y: number;
  /** Impulse in viewport heights per second. */
  fx: number;
  fy: number;
  /** Gaussian radius in viewport heights. */
  radius: number;
  /** Vortex strength around the point, added to the straight impulse. */
  swirl?: number;
  /** Which field receives it. For dye, `fx` is the amount of ink and `color` its pigment. */
  target?: 'velocity' | 'dye';
  color?: readonly [number, number, number];
}

const GAIN = 0.045;
const MAX_FORCE = 0.4;
const RADIUS = 0.075;

/**
 * Turns pointer movement into velocity impulses for the fluid. Fast moves are
 * split into several impulses along the path so they leave a continuous wake
 * instead of a dotted one.
 */
export class PointerForce {
  private readonly queue: Splat[] = [];
  private last: { x: number; y: number; t: number } | null = null;

  /** `size` is the box the fluid covers, in client pixels. */
  constructor(private readonly size: () => { width: number; height: number }) {
    window.addEventListener('pointermove', this.onMove, { passive: true });
    window.addEventListener('pointerleave', this.reset);
    window.addEventListener('pointercancel', this.reset);
    window.addEventListener('pointerup', this.onUp);
  }

  /** Returns and clears the impulses gathered since the last frame. */
  drain(): Splat[] {
    return this.queue.splice(0, this.queue.length);
  }

  push(splat: Splat): void {
    this.queue.push(splat);
  }

  dispose(): void {
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerleave', this.reset);
    window.removeEventListener('pointercancel', this.reset);
    window.removeEventListener('pointerup', this.onUp);
  }

  private readonly onMove = (e: PointerEvent): void => {
    const now = performance.now();
    const prev = this.last;
    this.last = { x: e.clientX, y: e.clientY, t: now };
    if (!prev) return;

    const dt = Math.max((now - prev.t) / 1000, 1 / 240);
    if (dt > 0.25) return; // pointer was parked; do not count the gap as one move

    const { width: w, height: h } = this.size();
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;

    let fx = (dx / h / dt) * GAIN;
    let fy = (-dy / h / dt) * GAIN;
    const mag = Math.hypot(fx, fy);
    if (mag < 1e-4) return;
    if (mag > MAX_FORCE) {
      fx *= MAX_FORCE / mag;
      fy *= MAX_FORCE / mag;
    }

    const steps = Math.min(6, Math.max(1, Math.ceil(Math.hypot(dx, dy) / (h * RADIUS * 0.6))));
    for (let i = 1; i <= steps; i++) {
      const k = i / steps;
      this.queue.push({
        x: (prev.x + dx * k) / w,
        y: 1 - (prev.y + dy * k) / h,
        fx: fx / steps,
        fy: fy / steps,
        radius: RADIUS,
      });
    }
  };

  private readonly onUp = (e: PointerEvent): void => {
    if (e.pointerType !== 'mouse') this.last = null;
  };

  private readonly reset = (): void => {
    this.last = null;
  };
}
