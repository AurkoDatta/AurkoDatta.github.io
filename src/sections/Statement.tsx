import { useEffect, useRef, type CSSProperties } from 'react';
import styles from './Statement.module.css';

interface Props {
  /** Words wrapped in *asterisks* take an accent colour once read. */
  text: string;
  label: string;
}

const SPREAD = 7; // how many words are mid-reveal at once

/**
 * A pinned paragraph that is read by scrolling: the section holds the screen
 * while the page scrolls through it, and each word comes into focus as the
 * scroll reaches it.
 */
export function Statement({ text, label }: Props) {
  const wrapRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  // An emphasised run opens at a word starting with * and closes at one ending with *.
  let inRun = false;
  const words = text.split(' ').map((raw) => {
    if (raw.startsWith('*')) inRun = true;
    const strong = inRun;
    if (raw.endsWith('*')) inRun = false;
    return { strong, word: raw.replace(/\*/g, '') };
  });

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const spans = Array.from(wrap.querySelectorAll<HTMLElement>('[data-w]'));
    let frame = 0;
    let last = -1;

    const tick = () => {
      frame = requestAnimationFrame(tick);
      const rect = wrap.getBoundingClientRect();
      const travel = rect.height - window.innerHeight;
      // Start a little before the section pins, finish a little before it lets go.
      const progress = Math.min(1, Math.max(0, (window.innerHeight * 0.35 - rect.top) / (travel + window.innerHeight * 0.2)));
      if (Math.abs(progress - last) < 0.0005) return;
      last = progress;

      const head = progress * (spans.length + SPREAD);
      for (let i = 0; i < spans.length; i++) {
        const p = Math.min(1, Math.max(0, (head - i) / SPREAD));
        spans[i].style.setProperty('--p', p.toFixed(3));
      }
      if (barRef.current) barRef.current.style.transform = `scaleY(${progress})`;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <section ref={wrapRef} className={styles.wrap} aria-label={label}>
      <div className={styles.pin}>
        <p className={styles.label}>
          <span className={styles.track}>
            <span ref={barRef} />
          </span>
          {label}
        </p>
        <p className={styles.text} aria-label={text.replace(/\*/g, '')}>
          {words.map(({ word, strong }, i) => (
            <span key={i} data-w data-strong={strong} aria-hidden="true" style={{ '--i': i } as CSSProperties}>
              {word}{' '}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
