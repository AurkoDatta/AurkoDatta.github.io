/**
 * Two-dimensional geometric optics for the light benches.
 *
 * A beam leaves a source and is traced through the pieces on a bench:
 * mirrors reflect it, splitters reflect half and pass half, prisms refract it
 * by Snell's law with a different refractive index per colour (so white light
 * entering glass fans out into three beams), walls and the bench edge absorb
 * it, and receptors absorb it and light up if it is the colour they need.
 *
 * Pure functions, no DOM: the same code draws the bench and checks solutions.
 */

export type Beam = 'white' | 'rust' | 'brass' | 'indigo';
export type Spectral = Exclude<Beam, 'white'>;

/** Refractive index of the glass for each colour. Spread far wider than real glass so the fan is usable. */
export const INDEX: Record<Spectral, number> = { rust: 1.4, brass: 1.5, indigo: 1.62 };
const SPECTRUM: Spectral[] = ['rust', 'brass', 'indigo'];

export const MIRROR_LENGTH = 120;
export const PRISM_SIDE = 96;
export const RECEPTOR_RADIUS = 20;

const EPS = 1e-4;
const MAX_DEPTH = 14;
const MAX_SEGMENTS = 160;

export type PieceKind = 'mirror' | 'splitter' | 'prism';

export interface Piece {
  id: string;
  kind: PieceKind;
  x: number;
  y: number;
  /** Radians. For a mirror or splitter, the direction of its face. */
  angle: number;
}

export interface Wall {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface Receptor {
  /** Id of the page entry this receptor opens. */
  id: string;
  x: number;
  y: number;
  needs: Beam;
  label: string;
}

export interface Level {
  id: string;
  width: number;
  height: number;
  source: { x: number; y: number; angle: number };
  walls: Wall[];
  receptors: Receptor[];
  /** Where the pieces start: parked out of the beam. */
  pieces: Piece[];
  /** One arrangement that lights every receptor, used by "solve for me". */
  solution: Piece[];
}

export interface Segment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: Beam;
  /** 0..1, how bright to draw it. */
  strength: number;
}

export interface TraceResult {
  segments: Segment[];
  /** Receptor id -> colour of the light on it, for receptors receiving the colour they need. */
  lit: Map<string, Beam>;
  /** Where beams end, for drawing the glow of the impact. */
  ends: { x: number; y: number; color: Beam }[];
}

interface Vec {
  x: number;
  y: number;
}

interface Ray {
  o: Vec;
  d: Vec;
  color: Beam;
  strength: number;
  depth: number;
}

const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y;

function reflect(d: Vec, n: Vec): Vec {
  const k = 2 * dot(d, n);
  return { x: d.x - k * n.x, y: d.y - k * n.y };
}

/**
 * Snell's law. `n` is the unit normal facing against `d`; `eta` is n1 / n2.
 * Returns null on total internal reflection.
 */
function refract(d: Vec, n: Vec, eta: number): Vec | null {
  const cosi = -dot(d, n);
  const k = 1 - eta * eta * (1 - cosi * cosi);
  if (k < 0) return null;
  const f = eta * cosi - Math.sqrt(k);
  return { x: eta * d.x + f * n.x, y: eta * d.y + f * n.y };
}

/** Distance along the ray to a segment, or Infinity. */
function hitSegment(o: Vec, d: Vec, a: Vec, b: Vec): number {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const det = d.x * ey - d.y * ex;
  if (Math.abs(det) < 1e-9) return Infinity;
  const ax = a.x - o.x;
  const ay = a.y - o.y;
  const t = (ax * ey - ay * ex) / det;
  const u = (ax * d.y - ay * d.x) / det;
  return t > EPS && u >= 0 && u <= 1 ? t : Infinity;
}

function hitCircle(o: Vec, d: Vec, c: Vec, r: number): number {
  const fx = o.x - c.x;
  const fy = o.y - c.y;
  const b = fx * d.x + fy * d.y;
  const disc = b * b - (fx * fx + fy * fy - r * r);
  if (disc < 0) return Infinity;
  const t = -b - Math.sqrt(disc);
  return t > EPS ? t : Infinity;
}

/** End points of a mirror or splitter. */
export function faceOf(p: Piece): [Vec, Vec] {
  const hx = (Math.cos(p.angle) * MIRROR_LENGTH) / 2;
  const hy = (Math.sin(p.angle) * MIRROR_LENGTH) / 2;
  return [
    { x: p.x - hx, y: p.y - hy },
    { x: p.x + hx, y: p.y + hy },
  ];
}

/** Corners of an equilateral prism, in order. */
export function cornersOf(p: Piece): [Vec, Vec, Vec] {
  const r = PRISM_SIDE / Math.sqrt(3);
  const at = (k: number): Vec => {
    const a = p.angle - Math.PI / 2 + (k * 2 * Math.PI) / 3;
    return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r };
  };
  return [at(0), at(1), at(2)];
}

/** Unit normal of edge a->b pointing away from `inside`. */
function outwardNormal(a: Vec, b: Vec, inside: Vec): Vec {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const len = Math.hypot(ex, ey);
  let n = { x: ey / len, y: -ex / len };
  if (dot(n, { x: a.x - inside.x, y: a.y - inside.y }) < 0) n = { x: -n.x, y: -n.y };
  return n;
}

export function trace(level: Level, pieces: Piece[], sourceOn = true): TraceResult {
  const segments: Segment[] = [];
  const lit = new Map<string, Beam>();
  const ends: TraceResult['ends'] = [];
  if (!sourceOn) return { segments, lit, ends };

  const { width: W, height: H } = level;
  const bounds: [Vec, Vec][] = [
    [{ x: 0, y: 0 }, { x: W, y: 0 }],
    [{ x: W, y: 0 }, { x: W, y: H }],
    [{ x: W, y: H }, { x: 0, y: H }],
    [{ x: 0, y: H }, { x: 0, y: 0 }],
  ];
  const faces = pieces.filter((p) => p.kind !== 'prism').map((p) => ({ piece: p, face: faceOf(p) }));
  const prisms = pieces.filter((p) => p.kind === 'prism').map((p) => ({ piece: p, corners: cornersOf(p) }));

  const queue: Ray[] = [
    {
      o: { x: level.source.x, y: level.source.y },
      d: { x: Math.cos(level.source.angle), y: Math.sin(level.source.angle) },
      color: 'white',
      strength: 1,
      depth: 0,
    },
  ];

  const push = (a: Vec, b: Vec, color: Beam, strength: number) =>
    segments.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, color, strength });

  while (queue.length > 0 && segments.length < MAX_SEGMENTS) {
    const ray = queue.pop() as Ray;
    const { o, d } = ray;

    let best = Infinity;
    let what: 'stop' | 'receptor' | 'face' | 'prism' = 'stop';
    let index = -1;
    let edge = -1;

    for (const [a, b] of bounds) {
      const t = hitSegment(o, d, a, b);
      if (t < best) [best, what] = [t, 'stop'];
    }
    for (const w of level.walls) {
      const t = hitSegment(o, d, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 });
      if (t < best) [best, what] = [t, 'stop'];
    }
    level.receptors.forEach((r, i) => {
      const t = hitCircle(o, d, r, RECEPTOR_RADIUS);
      if (t < best) [best, what, index] = [t, 'receptor', i];
    });
    faces.forEach((f, i) => {
      const t = hitSegment(o, d, f.face[0], f.face[1]);
      if (t < best) [best, what, index] = [t, 'face', i];
    });
    prisms.forEach((p, i) => {
      for (let e = 0; e < 3; e++) {
        const t = hitSegment(o, d, p.corners[e], p.corners[(e + 1) % 3]);
        if (t < best) [best, what, index, edge] = [t, 'prism', i, e];
      }
    });

    if (!Number.isFinite(best)) continue;
    const hit = { x: o.x + d.x * best, y: o.y + d.y * best };
    push(o, hit, ray.color, ray.strength);

    if (what === 'stop' || ray.depth >= MAX_DEPTH) {
      ends.push({ ...hit, color: ray.color });
      continue;
    }

    if (what === 'receptor') {
      const r = level.receptors[index];
      if (r.needs === ray.color) lit.set(r.id, ray.color);
      ends.push({ ...hit, color: ray.color });
      continue;
    }

    if (what === 'face') {
      const { piece, face } = faces[index];
      const ex = face[1].x - face[0].x;
      const ey = face[1].y - face[0].y;
      const len = Math.hypot(ex, ey);
      const n = { x: ey / len, y: -ex / len };
      const out = reflect(d, n);
      const next = (dir: Vec, strength: number): Ray => ({
        o: { x: hit.x + dir.x * EPS * 10, y: hit.y + dir.y * EPS * 10 },
        d: dir,
        color: ray.color,
        strength,
        depth: ray.depth + 1,
      });
      if (piece.kind === 'mirror') {
        queue.push(next(out, ray.strength));
      } else {
        queue.push(next(out, ray.strength * 0.8), next(d, ray.strength * 0.8));
      }
      continue;
    }

    // Prism. The glass bends each colour by its own index, so white light
    // becomes three beams from the first face onward.
    const { piece, corners } = prisms[index];
    const centre = { x: piece.x, y: piece.y };
    const nIn = outwardNormal(corners[edge], corners[(edge + 1) % 3], centre);
    if (dot(d, nIn) > 0) {
      // Reached the face from inside (the ray began within the glass): pass through.
      queue.push({ ...ray, o: { x: hit.x + d.x * EPS * 10, y: hit.y + d.y * EPS * 10 }, depth: ray.depth + 1 });
      continue;
    }

    const colors: Spectral[] = ray.color === 'white' ? SPECTRUM : [ray.color];
    for (const color of colors) {
      const n = INDEX[color];
      let dir = refract(d, nIn, 1 / n);
      if (!dir) continue;
      let pos = hit;
      let from = edge;

      for (let bounce = 0; bounce < 6; bounce++) {
        let t = Infinity;
        let exit = -1;
        for (let e = 0; e < 3; e++) {
          if (e === from) continue;
          const te = hitSegment(pos, dir, corners[e], corners[(e + 1) % 3]);
          if (te < t) [t, exit] = [te, e];
        }
        if (exit < 0) break;
        const at = { x: pos.x + dir.x * t, y: pos.y + dir.y * t };
        push(pos, at, color, ray.strength * 0.5);

        const nOut = outwardNormal(corners[exit], corners[(exit + 1) % 3], centre);
        const leaving = refract(dir, { x: -nOut.x, y: -nOut.y }, n);
        if (leaving) {
          queue.push({
            o: { x: at.x + leaving.x * EPS * 10, y: at.y + leaving.y * EPS * 10 },
            d: leaving,
            color,
            strength: ray.strength,
            depth: ray.depth + 1,
          });
          break;
        }
        // Total internal reflection: stay in the glass.
        dir = reflect(dir, nOut);
        pos = at;
        from = exit;
      }
    }
  }

  return { segments, lit, ends };
}
