import type { Level } from './optics';

const D = Math.PI / 180;

/**
 * The two benches. Coordinates are bench units (1000 x 600); the canvas scales
 * them to fit. Each `solution` was found by search and re-checked with the
 * tracer after rounding, so every bench is known to be solvable.
 */
export const levels: Record<'experience' | 'projects', Level> = {
  // One prism, two mirrors. The prism fans the beam into three; one colour can
  // be aimed straight at its receptor, the other two have to be turned.
  experience: {
    id: 'experience',
    width: 1000,
    height: 600,
    source: { x: 0, y: 170, angle: 0 },
    walls: [{ x1: 770, y1: 210, x2: 770, y2: 600 }],
    receptors: [
      { id: 'cibc-2026', x: 905, y: 110, needs: 'rust', label: '01' },
      { id: 'cibc-2025', x: 640, y: 480, needs: 'brass', label: '02' },
      { id: 'cibc-2024', x: 150, y: 470, needs: 'indigo', label: '03' },
    ],
    pieces: [
      { id: 'prism', kind: 'prism', x: 420, y: 536, angle: 0 },
      { id: 'm1', kind: 'mirror', x: 300, y: 550, angle: 0 },
      { id: 'm2', kind: 'mirror', x: 540, y: 550, angle: 0 },
    ],
    solution: [
      { id: 'prism', kind: 'prism', x: 207, y: 190, angle: 0.209 },
      { id: 'm1', kind: 'mirror', x: 419, y: 279, angle: 0.106 },
      { id: 'm2', kind: 'mirror', x: 357, y: 385, angle: 1.741 },
    ],
  },

  // A splitter keeps some white light for the first receptor, threading it past
  // the end of a wall; the rest goes through the prism. There is one mirror
  // more than is needed.
  projects: {
    id: 'projects',
    width: 1000,
    height: 600,
    source: { x: 500, y: 0, angle: 90 * D },
    walls: [
      { x1: 300, y1: 190, x2: 300, y2: 420 },
      { x1: 680, y1: 360, x2: 860, y2: 360 },
    ],
    receptors: [
      { id: 'sgvs', x: 90, y: 240, needs: 'white', label: '04' },
      { id: 'framebrawl', x: 910, y: 250, needs: 'rust', label: '05' },
      { id: 'rbac-audit', x: 880, y: 520, needs: 'brass', label: '06' },
      { id: 'webhook-relay', x: 120, y: 500, needs: 'indigo', label: '07' },
    ],
    pieces: [
      { id: 'splitter', kind: 'splitter', x: 300, y: 552, angle: 0 },
      { id: 'prism', kind: 'prism', x: 410, y: 538, angle: 0 },
      { id: 'm1', kind: 'mirror', x: 590, y: 552, angle: 0 },
      { id: 'm2', kind: 'mirror', x: 720, y: 552, angle: 0 },
      { id: 'm3', kind: 'mirror', x: 640, y: 505, angle: 0 },
    ],
    solution: [
      { id: 'splitter', kind: 'splitter', x: 493, y: 77, angle: -1.007 },
      { id: 'prism', kind: 'prism', x: 529, y: 244, angle: 1.618 },
      { id: 'm1', kind: 'mirror', x: 571, y: 373, angle: 0.147 },
      { id: 'm2', kind: 'mirror', x: 843, y: 436, angle: 1.747 },
      { id: 'm3', kind: 'mirror', x: 640, y: 505, angle: 0 },
    ],
  },
};

export type LevelId = keyof typeof levels;
