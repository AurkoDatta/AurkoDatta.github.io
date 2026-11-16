import { useEffect, useRef, useState } from 'react';
import { useGame, useGameState } from '../game/GameContext';
import {
  drawBackdrop,
  drawBeams,
  drawEnds,
  drawPieces,
  drawReceptors,
  drawSource,
  drawWalls,
  handleOf,
} from './draw';
import { cornersOf, faceOf, PRISM_SIDE, trace, type Level, type Piece, type TraceResult } from './optics';
import styles from './Bench.module.css';

interface Props {
  level: Level;
  /** Bench whose light feeds this one. Until that is solved, this bench is dark. */
  after?: string;
  title: string;
}

type Grab = { id: string; mode: 'move'; dx: number; dy: number } | { id: string; mode: 'turn' };

const MARGIN = 26;
const TOUCH_SLOP = 14; // extra reach for fingers, in bench units at full size

function distanceToSegment(px: number, py: number, a: { x: number; y: number }, b: { x: number; y: number }): number {
  const ex = b.x - a.x;
  const ey = b.y - a.y;
  const t = Math.max(0, Math.min(1, ((px - a.x) * ex + (py - a.y) * ey) / (ex * ex + ey * ey || 1)));
  return Math.hypot(px - (a.x + ex * t), py - (a.y + ey * t));
}

/**
 * An optical bench: a dark slab with a light source, receptors, and loose
 * pieces of glass. The visitor drags the pieces and turns them by their
 * handles (or the scroll wheel, or the keyboard); the beam is retraced every
 * frame. Lighting a receptor opens its entry on the page.
 */
export function Bench({ level, after, title }: Props) {
  const game = useGame();
  const { solved, unlocked, revision } = useGameState();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const piecesRef = useRef<Piece[]>(game.piecesFor(level.id) ?? level.pieces.map((p) => ({ ...p })));
  const openedRef = useRef(unlocked);
  openedRef.current = unlocked;
  const animRef = useRef<{ from: Piece[]; to: Piece[]; start: number } | null>(null);
  const [litCount, setLitCount] = useState(0);

  const powered = !after || solved.has(after);
  const poweredRef = useRef(powered);
  poweredRef.current = powered;
  const isSolved = solved.has(level.id);
  const allOpen = level.receptors.every((r) => unlocked.has(r.id));

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const font = getComputedStyle(document.documentElement).getPropertyValue('--font-label');
    let scale = 1;
    let frame = 0;
    let visible = false;
    let grab: Grab | null = null;
    let hover: string | null = null;
    let selected: string | null = null;
    let lastLit = -1;
    let result: TraceResult = { segments: [], lit: new Map(), ends: [] };
    const started = performance.now();

    const fit = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssWidth = canvas.clientWidth;
      scale = cssWidth / level.width;
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssWidth * (level.height / level.width) * dpr);
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    };

    const clamp = (p: Piece) => {
      p.x = Math.max(MARGIN, Math.min(level.width - MARGIN, p.x));
      p.y = Math.max(MARGIN, Math.min(level.height - MARGIN, p.y));
    };

    const toBench = (e: { clientX: number; clientY: number }) => {
      const rect = canvas.getBoundingClientRect();
      return { x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale };
    };

    /**
     * What is under a point. Reach grows as the bench shrinks, so on a phone the
     * zones of neighbouring pieces overlap; the nearest handle or body wins,
     * with a handle taking a tie.
     */
    const pick = (x: number, y: number, touch: boolean): Grab | null => {
      const reach = (touch ? TOUCH_SLOP : 4) / Math.min(1, scale);
      const pieces = piecesRef.current;
      let best: Grab | null = null;
      let bestDistance = Infinity;
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        const h = handleOf(p);
        const toHandle = Math.hypot(x - h.x, y - h.y);
        if (toHandle < 13 + reach && toHandle <= bestDistance) {
          best = { id: p.id, mode: 'turn' };
          bestDistance = toHandle;
        }
        const toBody = p.kind === 'prism' ? Math.hypot(x - p.x, y - p.y) : distanceToSegment(x, y, ...faceOf(p));
        const limit = p.kind === 'prism' ? PRISM_SIDE * 0.5 + reach : 14 + reach;
        if (toBody < limit && toBody < bestDistance) {
          best = { id: p.id, mode: 'move', dx: p.x - x, dy: p.y - y };
          bestDistance = toBody;
        }
      }
      return best;
    };

    const draw = (now: number) => {
      const time = (now - started) / 1000;

      // "Solve for me": glide the pieces to a known solution.
      const anim = animRef.current;
      if (anim) {
        const t = Math.min((now - anim.start) / 1300, 1);
        const k = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        piecesRef.current = anim.from.map((p, i) => ({
          ...p,
          x: p.x + (anim.to[i].x - p.x) * k,
          y: p.y + (anim.to[i].y - p.y) * k,
          angle: p.angle + (anim.to[i].angle - p.angle) * k,
        }));
        if (t === 1) {
          animRef.current = null;
          game.savePieces(level.id, piecesRef.current);
        }
      }

      const pieces = piecesRef.current;
      const on = poweredRef.current;
      result = trace(level, pieces, on);

      if (on) {
        const rect = canvas.getBoundingClientRect();
        game.report(result.lit, rect);
        if (result.lit.size === level.receptors.length) game.solve(level.id, pieces, result.segments, rect);
      }
      if (result.lit.size !== lastLit) {
        lastLit = result.lit.size;
        setLitCount(lastLit);
      }

      drawBackdrop(ctx, level);
      drawWalls(ctx, level);
      drawBeams(ctx, result.segments, time, !reduce);
      drawEnds(ctx, result.ends);
      drawSource(ctx, level, on);
      drawReceptors(ctx, level, result.lit, openedRef.current, reduce ? 0 : time, font);
      drawPieces(ctx, pieces, grab?.id ?? selected, hover);

      // Prism corners get a small glint so the glass reads as solid.
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      for (const p of pieces) {
        if (p.kind !== 'prism') continue;
        for (const c of cornersOf(p)) {
          ctx.beginPath();
          ctx.arc(c.x, c.y, 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      draw(now);
    };

    const start = () => {
      if (visible) return;
      visible = true;
      frame = requestAnimationFrame(tick);
    };
    const stop = () => {
      visible = false;
      cancelAnimationFrame(frame);
    };

    const onDown = (e: PointerEvent) => {
      if (animRef.current) return;
      const p = toBench(e);
      const hit = pick(p.x, p.y, e.pointerType !== 'mouse');
      if (!hit) {
        selected = null;
        return;
      }
      grab = hit;
      selected = hit.id;
      canvas.setPointerCapture(e.pointerId);
      canvas.dataset.grab = hit.mode;
      e.preventDefault();
    };

    // touch-action lets the page pan from the bench. A touch that lands on a
    // piece must not, and the only way to say so per touch is to cancel its
    // touchstart; the pointer events that drive the drag still arrive.
    const onTouchStart = (e: TouchEvent) => {
      if (grab) {
        e.preventDefault();
        return;
      }
      const t = e.changedTouches[0];
      if (!t || animRef.current) return;
      const p = toBench(t);
      if (pick(p.x, p.y, true)) e.preventDefault();
    };

    const onMove = (e: PointerEvent) => {
      const pt = toBench(e);
      if (!grab) {
        const over = pick(pt.x, pt.y, e.pointerType !== 'mouse');
        hover = over?.id ?? null;
        canvas.dataset.over = over ? over.mode : '';
        // While over a piece the wheel turns it, so the page must not scroll.
        if (over) canvas.setAttribute('data-lenis-prevent', '');
        else canvas.removeAttribute('data-lenis-prevent');
        return;
      }
      const g = grab;
      const piece = piecesRef.current.find((q) => q.id === g.id);
      if (!piece) return;
      if (g.mode === 'move') {
        piece.x = pt.x + g.dx;
        piece.y = pt.y + g.dy;
        clamp(piece);
      } else {
        const a = Math.atan2(pt.y - piece.y, pt.x - piece.x);
        piece.angle = piece.kind === 'prism' ? a + Math.PI / 2 : a;
      }
    };

    const onUp = () => {
      if (!grab) return;
      grab = null;
      delete canvas.dataset.grab;
      game.savePieces(level.id, piecesRef.current);
    };

    const onWheel = (e: WheelEvent) => {
      const id = hover ?? selected;
      const piece = piecesRef.current.find((q) => q.id === id);
      if (!piece || !hover) return;
      e.preventDefault();
      piece.angle += e.deltaY * 0.0022;
      selected = piece.id;
      game.savePieces(level.id, piecesRef.current);
    };

    // Keyboard: N / P choose a piece, arrows move it, Q / E turn it. Shift is finer.
    const onKey = (e: KeyboardEvent) => {
      const pieces = piecesRef.current;
      const index = pieces.findIndex((q) => q.id === selected);
      const key = e.key.toLowerCase();
      if (key === 'n' || key === 'p') {
        const next = (index + (key === 'n' ? 1 : -1) + pieces.length) % pieces.length;
        selected = pieces[index < 0 ? 0 : next].id;
        e.preventDefault();
        return;
      }
      const piece = pieces[index];
      if (!piece) return;
      const step = e.shiftKey ? 1 : 8;
      const turn = e.shiftKey ? 0.006 : 0.05;
      if (key === 'arrowleft') piece.x -= step;
      else if (key === 'arrowright') piece.x += step;
      else if (key === 'arrowup') piece.y -= step;
      else if (key === 'arrowdown') piece.y += step;
      else if (key === 'q') piece.angle -= turn;
      else if (key === 'e') piece.angle += turn;
      else return;
      clamp(piece);
      game.savePieces(level.id, pieces);
      e.preventDefault();
    };

    fit();
    draw(performance.now());

    const resize = new ResizeObserver(() => {
      fit();
      if (!visible) draw(performance.now());
    });
    resize.observe(canvas);
    const observer = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()), {
      rootMargin: '10% 0px',
    });
    observer.observe(canvas);

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', onUp);
    canvas.addEventListener('pointercancel', onUp);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('keydown', onKey);

    return () => {
      stop();
      resize.disconnect();
      observer.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('keydown', onKey);
    };
  }, [game, level]);

  // "Start over" clears what the game remembers; put the glass back too. Only
  // on the change from some progress to none, never while a bench is in play.
  const hasProgress = unlocked.size > 0 || solved.size > 0 || game.recordOf(level.id) !== null;
  const hadProgress = useRef(hasProgress);
  useEffect(() => {
    if (hadProgress.current && !hasProgress) {
      animRef.current = {
        from: piecesRef.current.map((p) => ({ ...p })),
        to: level.pieces.map((p) => ({ ...p })),
        start: performance.now(),
      };
    }
    hadProgress.current = hasProgress;
  }, [hasProgress, level, revision]);

  const glide = (to: Piece[]) => {
    animRef.current = { from: piecesRef.current.map((p) => ({ ...p })), to, start: performance.now() };
  };

  const openAll = () => {
    game.open(level.receptors.map((r) => ({ id: r.id, beam: r.needs })));
    game.skip(level.id);
  };

  const status = !powered
    ? 'No light yet. It arrives when the bench above is solved.'
    : isSolved
      ? 'Solved. The light passes on.'
      : `${litCount} of ${level.receptors.length} receptors lit`;

  return (
    <div id={`bench-${level.id}`} className={styles.bench} data-powered={powered} data-solved={isSolved}>
      <div className={styles.bar}>
        <p className={styles.title}>{title}</p>
        <p className={styles.status} role="status">
          <span className={styles.lamp} />
          {status}
        </p>
      </div>

      <div className={styles.slab}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          style={{ aspectRatio: `${level.width} / ${level.height}` }}
          tabIndex={0}
          role="application"
          aria-label={`${title}. Optical puzzle. Keys: N and P choose a piece, arrow keys move it, Q and E turn it. The Open without playing button below skips it.`}
        />
        {!powered && <p className={styles.dark}>Waiting for light</p>}
      </div>

      <div className={styles.foot}>
        <p className={styles.help}>
          Drag the glass. Turn it by its handle<span className={styles.mouse}>, or with the scroll wheel</span>. Each ring
          wants light of its own colour.
        </p>
        <div className={styles.actions}>
          <button type="button" onClick={() => glide(level.pieces.map((p) => ({ ...p })))}>
            Reset
          </button>
          <button type="button" onClick={() => glide(level.solution.map((p) => ({ ...p })))} disabled={!powered}>
            Solve for me
          </button>
          <button type="button" onClick={openAll} disabled={allOpen && isSolved}>
            Open without playing
          </button>
        </div>
      </div>
    </div>
  );
}
