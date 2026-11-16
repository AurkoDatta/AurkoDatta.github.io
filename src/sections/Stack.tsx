import { useEffect, useRef } from 'react';
import { useGame, useGameState } from '../game/GameContext';
import { MAX_LENSES } from '../gl/FluidType';
import styles from './Stack.module.css';

const tools = [
  'Java',
  'Spring Boot',
  'TypeScript',
  'React',
  'Node.js',
  'PostgreSQL',
  'Rust',
  'C#',
  'Python',
  'Docker',
  'Redis',
  'SQL',
  'C++',
];

interface Body {
  x: number;
  y: number;
  px: number; // previous position: velocity is implicit (Verlet)
  py: number;
  r: number;
  el: HTMLElement;
  /** True once it has dropped into the field; from then on the top edge holds it in. */
  inside: boolean;
}

const GRAVITY = 1700; // px/s^2
const SUBSTEPS = 3;
const DAMPING = 0.996;
const RESTITUTION = 0.35;
const MAX_SPEED = 26; // px per substep, so nothing can be launched out of the field
const SCROLL_NUDGE = 0.02;

/**
 * The tools from the resume as glass lenses under gravity. A small Verlet
 * solver moves them: they fall in when the section arrives, pile up, collide,
 * shift a little when the page scrolls, and can be picked up and thrown. The lenses
 * themselves are drawn by the fluid's shader, so they refract what is behind
 * them; this component owns the physics and the labels.
 */
export function Stack() {
  const game = useGame();
  const { mode } = useGameState();
  const fieldRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const els = Array.from(field.querySelectorAll<HTMLElement>('[data-lens]')).slice(0, MAX_LENSES);

    let width = field.clientWidth;
    let height = field.clientHeight;
    let bodies: Body[] = [];
    let running = false;
    let released = false;
    let frame = 0;
    let last = performance.now();
    let lastScroll = window.scrollY;
    let held: { body: Body; x: number; y: number } | null = null;

    const layout = () => {
      width = field.clientWidth;
      height = field.clientHeight;
      const scale = Math.min(1, Math.max(0.5, width / 1150));
      bodies = els.map((el, i) => {
        const r = (30 + (el.textContent ?? '').length * 4.9) * scale;
        el.style.width = el.style.height = `${r * 2}px`;
        // Start in a staggered row above the field, ready to drop.
        const x = ((i + 0.5) / els.length) * (width - 2 * r) + r;
        const y = reduce ? height - r - (i % 3) * r * 1.6 : -r - 60 - (i % 4) * 150;
        return { x, y, px: x, py: y, r, el, inside: reduce };
      });
      if (reduce) for (let i = 0; i < 40; i++) solve();
      draw();
    };

    const solve = () => {
      for (const b of bodies) {
        if (b.x < b.r) {
          const v = b.x - b.px;
          b.x = b.r;
          b.px = b.x + v * RESTITUTION;
        } else if (b.x > width - b.r) {
          const v = b.x - b.px;
          b.x = width - b.r;
          b.px = b.x + v * RESTITUTION;
        }
        if (b.y > height - b.r) {
          const v = b.y - b.py;
          b.y = height - b.r;
          b.py = b.y + v * RESTITUTION;
        }
        // The top is open only for the first drop in.
        if (b.y > b.r) b.inside = true;
        else if (b.inside) {
          const v = b.y - b.py;
          b.y = b.r;
          b.py = b.y + v * RESTITUTION;
        }
      }
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const a = bodies[i];
          const b = bodies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2);
          const overlap = (min - d) / d;
          // Heavier (larger) lenses give way less.
          const ma = a.r * a.r;
          const mb = b.r * b.r;
          const ka = mb / (ma + mb);
          const kb = ma / (ma + mb);
          a.x -= dx * overlap * ka;
          a.y -= dy * overlap * ka;
          b.x += dx * overlap * kb;
          b.y += dy * overlap * kb;
        }
      }
    };

    const step = (dt: number) => {
      const h = dt / SUBSTEPS;
      for (let s = 0; s < SUBSTEPS; s++) {
        for (const b of bodies) {
          if (held?.body === b) {
            // The held lens follows the pointer on a stiff spring; its velocity
            // on release is whatever the pointer gave it.
            b.px = b.x;
            b.py = b.y;
            b.x += (held.x - b.x) * 0.45;
            b.y += (held.y - b.y) * 0.45;
            continue;
          }
          let vx = (b.x - b.px) * DAMPING;
          let vy = (b.y - b.py) * DAMPING;
          const speed = Math.hypot(vx, vy);
          if (speed > MAX_SPEED) {
            vx *= MAX_SPEED / speed;
            vy *= MAX_SPEED / speed;
          }
          b.px = b.x;
          b.py = b.y;
          b.x += vx;
          b.y += vy + GRAVITY * h * h;
        }
        solve();
        solve();
      }
    };

    const draw = () => {
      const rect = field.getBoundingClientRect();
      const fluid = game.canvas;
      for (let i = 0; i < bodies.length; i++) {
        const b = bodies[i];
        b.el.style.transform = `translate3d(${b.x - b.r}px, ${b.y - b.r}px, 0)`;
        if (fluid) {
          fluid.lenses[i * 3] = rect.left + b.x;
          fluid.lenses[i * 3 + 1] = rect.top + b.y;
          fluid.lenses[i * 3 + 2] = b.r;
        }
      }
      if (fluid) fluid.lensCount = bodies.length;
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 1 / 30);
      last = now;

      // The page moving under the lenses nudges them, lightly: enough to make
      // the pile shift, never enough to throw it.
      const scroll = window.scrollY;
      const kick = Math.max(-40, Math.min(40, scroll - lastScroll)) * SCROLL_NUDGE;
      lastScroll = scroll;
      if (kick !== 0) for (const b of bodies) if (held?.body !== b) b.py -= kick;

      step(dt);
      draw();

      // A moving lens drags the fluid with it.
      const fluid = game.canvas;
      if (fluid && held) {
        const b = held.body;
        const rect = field.getBoundingClientRect();
        fluid.impulse(rect.left + b.x, rect.top + b.y, ((b.x - b.px) / window.innerHeight) * 3, (-(b.y - b.py) / window.innerHeight) * 3, 0.09);
      }
    };

    const start = () => {
      if (running || reduce) return;
      running = true;
      last = performance.now();
      lastScroll = window.scrollY;
      frame = requestAnimationFrame(tick);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(frame);
      const fluid = game.canvas;
      if (fluid) fluid.lensCount = 0;
    };

    const local = (e: PointerEvent) => {
      const rect = field.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onDown = (e: PointerEvent) => {
      const p = local(e);
      const body = bodies.find((b) => Math.hypot(b.x - p.x, b.y - p.y) < b.r);
      if (!body) return;
      held = { body, x: p.x, y: p.y };
      field.setPointerCapture(e.pointerId);
      field.dataset.holding = 'true';
      e.preventDefault();
    };

    // The field pans the page vertically, which would cancel a lens being
    // dragged up or down. A touch that starts on a lens keeps the page still.
    const onTouchStart = (e: TouchEvent) => {
      const t = e.changedTouches[0];
      if (!t) return;
      const rect = field.getBoundingClientRect();
      const x = t.clientX - rect.left;
      const y = t.clientY - rect.top;
      if (held || bodies.some((b) => Math.hypot(b.x - x, b.y - y) < b.r)) e.preventDefault();
    };

    const onMove = (e: PointerEvent) => {
      if (!held) return;
      const p = local(e);
      held.x = p.x;
      held.y = p.y;
    };

    const onUp = () => {
      held = null;
      delete field.dataset.holding;
    };

    layout();

    // Simulate only while the field is near the screen; drop the lenses in the
    // first time it arrives.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          if (!released) released = true;
          start();
        } else {
          stop();
        }
      },
      { rootMargin: '20% 0px' },
    );
    observer.observe(field);
    const resize = new ResizeObserver(() => {
      if (Math.abs(field.clientWidth - width) > 1) layout();
    });
    resize.observe(field);

    field.addEventListener('pointerdown', onDown);
    field.addEventListener('pointermove', onMove);
    field.addEventListener('pointerup', onUp);
    field.addEventListener('pointercancel', onUp);
    field.addEventListener('touchstart', onTouchStart, { passive: false });

    return () => {
      stop();
      observer.disconnect();
      resize.disconnect();
      field.removeEventListener('pointerdown', onDown);
      field.removeEventListener('pointermove', onMove);
      field.removeEventListener('pointerup', onUp);
      field.removeEventListener('pointercancel', onUp);
      field.removeEventListener('touchstart', onTouchStart);
    };
  }, [game, mode]);

  return (
    <section className={styles.section} aria-labelledby="stack-heading">
      <header className={styles.header}>
        <h2 id="stack-heading" className={styles.heading}>
          Tools I have worked with
        </h2>
        <p className={styles.note}>Pick one up. Throw it.</p>
      </header>

      {/* In live mode the shader draws the glass; otherwise CSS does. */}
      <div ref={fieldRef} className={styles.field} data-drawn={mode === 'live' ? 'shader' : 'css'}>
        <ul className={styles.list}>
          {tools.map((tool) => (
            <li key={tool} data-lens className={styles.lens}>
              {tool}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
