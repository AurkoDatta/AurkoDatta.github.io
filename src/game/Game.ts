import type { FluidType } from '../gl/FluidType';
import type { Beam, Piece, Segment } from '../light/optics';
import { readColor, type Rgb } from '../theme';

/** pending: deciding. live: WebGL fluid is running. still: plain DOM. */
export type RenderMode = 'pending' | 'live' | 'still';

export const INK_COLORS = ['rust', 'indigo', 'brass'] as const;
export type InkColor = (typeof INK_COLORS)[number];

export interface GameState {
  mode: RenderMode;
  /** Entry id -> the colour of light that opened it. */
  unlocked: ReadonlyMap<string, Beam>;
  total: number;
  /** Benches that have had every receptor lit at once. */
  solved: ReadonlySet<string>;
  /** Goes up whenever something worth redrawing the print for has changed. */
  revision: number;
}

/** What is kept about a bench between visits. */
export interface BenchRecord {
  pieces: Piece[];
  /** The beam as it was at the moment the bench was solved, for the print. */
  segments: Segment[] | null;
}

const STORAGE_KEY = 'aurko.light.v1';
/** Entries that were replaced: a visitor who lit the old one keeps the slot lit. */
const RENAMED: Record<string, string> = { rtx: 'framebrawl' };

/** Slow Lissajous paths for three faint clouds of colour in the fluid. */
const CLOUDS: { color: InkColor; ax: number; ay: number; px: number; py: number }[] = [
  { color: 'rust', ax: 0.31, ay: 0.23, px: 0.0, py: 1.3 },
  { color: 'indigo', ax: 0.23, ay: 0.29, px: 2.1, py: 0.2 },
  { color: 'brass', ax: 0.19, ay: 0.34, px: 4.2, py: 3.4 },
];

const BEAMS: Beam[] = ['white', 'rust', 'brass', 'indigo'];

/** Each beam's colour as light, for what it spills into the fluid. */
const GLOW: Record<Beam, Rgb> = {
  white: [1, 0.86, 0.6],
  rust: [1, 0.5, 0.32],
  brass: [1, 0.8, 0.43],
  indigo: [0.5, 0.6, 1],
};
const isBeam = (v: unknown): v is Beam => typeof v === 'string' && (BEAMS as string[]).includes(v);

/**
 * The activity that runs through the page: two optical benches where a beam
 * has to be bent, split and steered onto receptors. Each receptor opens one
 * entry on the page. This holds what has been opened and solved, remembers it
 * between visits, and gives the fluid behind the page something to do.
 */
export class Game {
  private state: GameState;
  private readonly listeners = new Set<() => void>();
  private fluid: FluidType | null = null;
  private readonly palette: Record<InkColor, Rgb>;

  private readonly unlocked = new Map<string, Beam>();
  private readonly solved = new Set<string>();
  private readonly benches = new Map<string, BenchRecord>();
  private time = 0;

  constructor(readonly total: number) {
    this.load();
    this.palette = {
      rust: readColor('--rust'),
      indigo: readColor('--indigo'),
      brass: readColor('--brass'),
    };
    this.state = this.snapshot('pending', 0);
  }

  // --- store ---------------------------------------------------------------

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getState = (): GameState => this.state;

  attach(fluid: FluidType | null): void {
    this.fluid = fluid;
  }

  /** The running fluid, for page elements that draw into it. Null when there is none. */
  get canvas(): FluidType | null {
    return this.fluid;
  }

  setMode(mode: RenderMode): void {
    if (mode !== this.state.mode) this.emit(mode, false);
  }

  // --- benches -------------------------------------------------------------

  /** Saved arrangement of a bench's pieces, if the visitor has moved any. */
  piecesFor(levelId: string): Piece[] | null {
    return this.benches.get(levelId)?.pieces ?? null;
  }

  recordOf(levelId: string): BenchRecord | null {
    return this.benches.get(levelId) ?? null;
  }

  savePieces(levelId: string, pieces: Piece[]): void {
    const prev = this.benches.get(levelId);
    this.benches.set(levelId, { pieces: pieces.map((p) => ({ ...p })), segments: prev?.segments ?? null });
    this.save();
  }

  /**
   * Receptors currently lit on a bench. Anything lit for the first time stays
   * opened from then on. Returns true if something new was opened.
   */
  report(lit: ReadonlyMap<string, Beam>, origin?: DOMRect): boolean {
    let changed = false;
    for (const [id, beam] of lit) {
      if (this.unlocked.has(id)) continue;
      this.unlocked.set(id, beam);
      changed = true;
      if (origin) this.flare(origin, beam);
    }
    if (changed) {
      this.save();
      this.emit(this.state.mode, true);
    }
    return changed;
  }

  /** Every receptor on a bench is lit at once. Keeps the beam for the print. */
  solve(levelId: string, pieces: Piece[], segments: Segment[], origin?: DOMRect): void {
    if (this.solved.has(levelId)) return;
    this.solved.add(levelId);
    this.benches.set(levelId, {
      pieces: pieces.map((p) => ({ ...p })),
      segments: segments.map((s) => ({ ...s })),
    });
    this.save();
    this.emit(this.state.mode, true);
    if (origin) for (const beam of ['rust', 'brass', 'indigo'] as const) this.flare(origin, beam);
  }

  /** Open entries without lighting them: keyboard use, or choosing not to play. */
  open(ids: readonly { id: string; beam: Beam }[]): void {
    let changed = false;
    for (const { id, beam } of ids) {
      if (this.unlocked.has(id)) continue;
      this.unlocked.set(id, beam);
      changed = true;
    }
    if (changed) {
      this.save();
      this.emit(this.state.mode, true);
    }
  }

  /** Let the next bench's light on without solving this one. */
  skip(levelId: string): void {
    if (this.solved.has(levelId)) return;
    this.solved.add(levelId);
    this.save();
    this.emit(this.state.mode, true);
  }

  reset(): void {
    this.unlocked.clear();
    this.solved.clear();
    this.benches.clear();
    this.save();
    this.emit(this.state.mode, true);
  }

  /** Called by the fluid once per frame. */
  update(dt: number): void {
    const fluid = this.fluid;
    if (!fluid) return;
    this.time += dt;

    // Three faint clouds of colour wander the screen and stir it as they go,
    // strongest on the first screen and thinner over the reading sections.
    const w = window.innerWidth;
    const h = window.innerHeight;
    const depth = Math.min(window.scrollY / h, 1);
    const strength = 1 - depth * 0.62;
    fluid.wash = 0.62 - depth * 0.3;

    for (const c of CLOUDS) {
      const tx = this.time * c.ax + c.px;
      const ty = this.time * c.ay + c.py;
      const x = (0.5 + 0.44 * Math.sin(tx)) * w;
      const y = (0.5 + 0.4 * Math.cos(ty)) * h;
      const vx = 0.44 * Math.cos(tx) * c.ax * (w / h);
      const vy = 0.4 * Math.sin(ty) * c.ay;
      fluid.ink(x, y, 0.16 * dt * strength, 0.06, this.palette[c.color]);
      fluid.impulse(x, y, vx * 3 * dt, vy * 3 * dt, 0.1);
    }
  }

  // --- internals -----------------------------------------------------------

  /** Colour spills from a bench into the fluid around it when light lands. */
  private flare(origin: DOMRect, beam: Beam): void {
    const fluid = this.fluid;
    if (!fluid) return;
    // The colour of the light itself, not the darker ink of the same name.
    const rgb = GLOW[beam];
    for (let i = 0; i < 5; i++) {
      const edge = Math.random();
      const side = Math.random() < 0.5;
      const x = side ? origin.left + edge * origin.width : Math.random() < 0.5 ? origin.left : origin.right;
      const y = side ? (Math.random() < 0.5 ? origin.top : origin.bottom) : origin.top + edge * origin.height;
      fluid.ink(x, y, 0.5, 0.03 + Math.random() * 0.03, rgb);
      fluid.swirl(x, y, (Math.random() - 0.5) * 0.6, 0.14);
    }
  }

  private snapshot(mode: RenderMode, revision: number): GameState {
    return {
      mode,
      unlocked: new Map(this.unlocked),
      total: this.total,
      solved: new Set(this.solved),
      revision,
    };
  }

  private emit(mode: RenderMode, bump: boolean): void {
    this.state = this.snapshot(mode, this.state.revision + (bump ? 1 : 0));
    for (const l of this.listeners) l();
  }

  private load(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw) as {
        unlocked?: Record<string, unknown>;
        solved?: unknown[];
        benches?: Record<string, BenchRecord>;
      };
      for (const [id, beam] of Object.entries(data.unlocked ?? {})) {
        if (isBeam(beam)) this.unlocked.set(RENAMED[id] ?? id, beam);
      }
      for (const id of data.solved ?? []) if (typeof id === 'string') this.solved.add(id);
      for (const [id, record] of Object.entries(data.benches ?? {})) {
        if (Array.isArray(record?.pieces)) this.benches.set(id, { pieces: record.pieces, segments: record.segments ?? null });
      }
    } catch {
      // Storage unavailable or unreadable: start fresh.
    }
  }

  private save(): void {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          unlocked: Object.fromEntries(this.unlocked),
          solved: [...this.solved],
          benches: Object.fromEntries(this.benches),
        }),
      );
    } catch {
      // Private mode or full storage: progress just lasts for this visit.
    }
  }
}
