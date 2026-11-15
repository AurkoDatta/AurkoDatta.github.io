import {
  cornersOf,
  faceOf,
  RECEPTOR_RADIUS,
  type Beam,
  type Level,
  type Piece,
  type Segment,
  type TraceResult,
} from './optics';

/** Light colours: the page's inks as they look when they are a beam on dark glass. */
export const LIGHT: Record<Beam, string> = {
  white: '255, 244, 226',
  rust: '255, 118, 72',
  brass: '255, 204, 110',
  indigo: '124, 148, 255',
};

export const HANDLE_REACH = 30;

/** Where a piece's turning handle sits. */
export function handleOf(p: Piece): { x: number; y: number } {
  if (p.kind === 'prism') {
    const [apex] = cornersOf(p);
    const dx = apex.x - p.x;
    const dy = apex.y - p.y;
    const len = Math.hypot(dx, dy);
    return { x: apex.x + (dx / len) * HANDLE_REACH, y: apex.y + (dy / len) * HANDLE_REACH };
  }
  const [, end] = faceOf(p);
  return { x: end.x + Math.cos(p.angle) * HANDLE_REACH, y: end.y + Math.sin(p.angle) * HANDLE_REACH };
}

export function drawBackdrop(ctx: CanvasRenderingContext2D, level: Level): void {
  const { width: W, height: H } = level;
  const bg = ctx.createRadialGradient(W * 0.3, H * 0.2, 0, W * 0.5, H * 0.5, W * 0.8);
  bg.addColorStop(0, '#1b1d28');
  bg.addColorStop(1, '#0b0c11');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // A faint grid of dots, like an optical table.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  for (let x = 50; x < W; x += 50) {
    for (let y = 50; y < H; y += 50) {
      ctx.beginPath();
      ctx.arc(x, y, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function drawWalls(ctx: CanvasRenderingContext2D, level: Level): void {
  ctx.lineCap = 'round';
  for (const w of level.walls) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(w.x1, w.y1);
    ctx.lineTo(w.x2, w.y2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

/** Beams, drawn additively: a wide soft glow, a tighter one, and a bright core. */
export function drawBeams(ctx: CanvasRenderingContext2D, segments: readonly Segment[], time = 0, flow = true): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (const [width, alpha] of [
    [18, 0.07],
    [7, 0.2],
    [2.2, 0.95],
  ]) {
    ctx.lineWidth = width;
    for (const s of segments) {
      ctx.strokeStyle = `rgba(${LIGHT[s.color]}, ${alpha * s.strength})`;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
  }
  if (flow) {
    // Short bright dashes that run along the beam, so it reads as moving.
    ctx.setLineDash([3, 26]);
    ctx.lineDashOffset = -time * 120;
    ctx.lineWidth = 2.6;
    for (const s of segments) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 * s.strength})`;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  ctx.restore();
}

export function drawEnds(ctx: CanvasRenderingContext2D, ends: TraceResult['ends']): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const e of ends) {
    const g = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, 22);
    g.addColorStop(0, `rgba(${LIGHT[e.color]}, 0.55)`);
    g.addColorStop(1, `rgba(${LIGHT[e.color]}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(e.x, e.y, 22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawReceptors(
  ctx: CanvasRenderingContext2D,
  level: Level,
  lit: ReadonlyMap<string, Beam>,
  opened: ReadonlyMap<string, Beam>,
  time: number,
  font: string,
): void {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const r of level.receptors) {
    const rgb = LIGHT[r.needs];
    const on = lit.has(r.id);

    if (on) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 1 + 0.12 * Math.sin(time * 4);
      const g = ctx.createRadialGradient(r.x, r.y, 0, r.x, r.y, RECEPTOR_RADIUS * 3.2 * pulse);
      g.addColorStop(0, `rgba(${rgb}, 0.95)`);
      g.addColorStop(0.3, `rgba(${rgb}, 0.4)`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(r.x, r.y, RECEPTOR_RADIUS * 3.2 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // The ring shows which colour it wants; a filled centre means it has been opened.
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(${rgb}, ${on ? 1 : 0.75})`;
    ctx.beginPath();
    ctx.arc(r.x, r.y, RECEPTOR_RADIUS, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = `rgba(${rgb}, ${on ? 0.9 : opened.has(r.id) ? 0.4 : 0.1})`;
    ctx.beginPath();
    ctx.arc(r.x, r.y, RECEPTOR_RADIUS - 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = `500 13px ${font}`;
    ctx.fillStyle = on ? 'rgba(12, 12, 16, 0.9)' : `rgba(${rgb}, 0.95)`;
    ctx.fillText(r.label, r.x, r.y + 0.5);
  }
}

export function drawSource(ctx: CanvasRenderingContext2D, level: Level, on: boolean): void {
  const { x, y, angle } = level.source;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-4, -13, 26, 26, 4);
  ctx.fill();
  ctx.stroke();
  if (on) {
    ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(22, 0, 0, 22, 0, 26);
    g.addColorStop(0, `rgba(${LIGHT.white}, 0.9)`);
    g.addColorStop(1, `rgba(${LIGHT.white}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(22, 0, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawPieces(
  ctx: CanvasRenderingContext2D,
  pieces: readonly Piece[],
  active: string | null,
  hover: string | null,
): void {
  for (const p of pieces) {
    const emphasis = p.id === active ? 1 : p.id === hover ? 0.7 : 0.4;
    const handle = handleOf(p);

    // Stem and knob of the turning handle.
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.22 + emphasis * 0.4})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (p.kind === 'prism') {
      const [apex] = cornersOf(p);
      ctx.moveTo(apex.x, apex.y);
    } else {
      const [, end] = faceOf(p);
      ctx.moveTo(end.x, end.y);
    }
    ctx.lineTo(handle.x, handle.y);
    ctx.stroke();
    ctx.fillStyle = `rgba(255, 255, 255, ${0.25 + emphasis * 0.7})`;
    ctx.beginPath();
    ctx.arc(handle.x, handle.y, 6, 0, Math.PI * 2);
    ctx.fill();

    if (p.kind === 'prism') {
      const c = cornersOf(p);
      ctx.beginPath();
      ctx.moveTo(c[0].x, c[0].y);
      ctx.lineTo(c[1].x, c[1].y);
      ctx.lineTo(c[2].x, c[2].y);
      ctx.closePath();
      const g = ctx.createLinearGradient(c[0].x, c[0].y, (c[1].x + c[2].x) / 2, (c[1].y + c[2].y) / 2);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
      g.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineJoin = 'round';
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.5 + emphasis * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else {
      const [a, b] = faceOf(p);
      ctx.lineCap = 'round';
      if (p.kind === 'mirror') {
        // Silvered face with a darker backing.
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.strokeStyle = `rgba(236, 240, 255, ${0.7 + emphasis * 0.3})`;
        ctx.lineWidth = 3;
        ctx.stroke();
      } else {
        // Half-silvered: drawn as a dashed line.
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([7, 6]);
        ctx.strokeStyle = `rgba(236, 240, 255, ${0.65 + emphasis * 0.35})`;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
  }
}
