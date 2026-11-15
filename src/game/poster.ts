import { drawBackdrop, drawBeams, drawEnds, drawReceptors, drawWalls, LIGHT } from '../light/draw';
import { levels } from '../light/levels';
import type { Beam, Level } from '../light/optics';
import type { Game } from './Game';

const WIDTH = 1200;
const HEIGHT = 1800;
const MARGIN = 96;
const PANEL_TOP = 300;
const PANEL_GAP = 36;

function token(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

/** FNV-1a over the visitor's own arrangements, as a short serial number for the print. */
function serial(game: Game): string {
  let h = 0x811c9dc5;
  const feed = (n: number) => {
    h ^= n & 0xff;
    h = Math.imul(h, 0x01000193);
  };
  for (const level of Object.values(levels)) {
    for (const p of game.recordOf(level.id)?.pieces ?? []) {
      feed(Math.round(p.x));
      feed(Math.round(p.y));
      feed(Math.round(p.angle * 40));
    }
  }
  return (h >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Draws the print: each bench as the visitor solved it, with their own beam
 * paths. No two visitors place the glass the same way, so no two prints match.
 */
export function renderPoster(canvas: HTMLCanvasElement, game: Game): string {
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const paper = token('--paper');
  const ink = token('--ink');
  const block = token('--font-block');
  const label = token('--font-label');

  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Name.
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  ctx.font = `900 expanded 118px ${block}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '-4px';
  const firstWidth = ctx.measureText('AURKO ').width;
  const lastWidth = ctx.measureText('DATTA').width;
  const left = (WIDTH - firstWidth - lastWidth) / 2;
  ctx.fillStyle = token('--indigo');
  ctx.fillText('AURKO ', left, 214);
  ctx.fillStyle = token('--rust');
  ctx.fillText('DATTA', left + firstWidth, 214);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  // Benches.
  const panelWidth = WIDTH - MARGIN * 2;
  const list: Level[] = [levels.experience, levels.projects];
  list.forEach((level, i) => {
    const scale = panelWidth / level.width;
    const panelHeight = level.height * scale;
    const top = PANEL_TOP + i * (panelHeight + PANEL_GAP);
    const record = game.recordOf(level.id);

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(MARGIN, top, panelWidth, panelHeight, 28);
    ctx.clip();
    ctx.translate(MARGIN, top);
    ctx.scale(scale, scale);
    drawBackdrop(ctx, level);
    drawWalls(ctx, level);
    if (record?.segments) {
      drawBeams(ctx, record.segments, 0, false);
      const ends = record.segments.map((s) => ({ x: s.x2, y: s.y2, color: s.color }));
      drawEnds(ctx, ends);
      const lit = new Map<string, Beam>(level.receptors.map((r) => [r.id, r.needs]));
      drawReceptors(ctx, level, lit, lit, 0, label);
    } else {
      drawReceptors(ctx, level, new Map(), new Map(), 0, label);
      ctx.fillStyle = `rgba(${LIGHT.white}, 0.5)`;
      ctx.font = `500 22px ${label}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
      ctx.fillText('NOT YET SOLVED', level.width / 2, level.height / 2);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }
    ctx.restore();
  });

  // Caption.
  const number = serial(game);
  const date = new Date()
    .toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' })
    .toUpperCase();
  ctx.fillStyle = ink;
  ctx.textBaseline = 'alphabetic';
  ctx.fillRect(MARGIN, HEIGHT - 132, WIDTH - MARGIN * 2, 1.5);
  ctx.font = `500 21px ${label}`;
  ctx.textAlign = 'left';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillText(`LIGHT ROUTED BY A VISITOR, ${date}`, MARGIN, HEIGHT - 88);
  ctx.textAlign = 'right';
  ctx.fillText(`NO. ${number}`, WIDTH - MARGIN, HEIGHT - 88);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  return number;
}
