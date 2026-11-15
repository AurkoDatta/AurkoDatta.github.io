import { useEffect, useState } from 'react';
import { useGameState } from '../game/GameContext';
import styles from './Preloader.module.css';

const MIN_MS = 1100;

/**
 * A short curtain while the fonts and the fluid start. Counts to 100, then
 * splits open. It waits for the page to be ready but never less than a beat,
 * so it does not flash.
 */
export function Preloader() {
  const { mode } = useGameState();
  const [count, setCount] = useState(0);
  const [gone, setGone] = useState(false);
  const ready = mode !== 'pending';

  useEffect(() => {
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now: number) {
      const t = Math.min((now - start) / MIN_MS, 1);
      // Ease out, and hold at 92 until the page is actually ready.
      const eased = 1 - Math.pow(1 - t, 3);
      setCount((prev) => Math.max(prev, Math.round(eased * 92)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!ready || count < 92) return;
    setCount(100);
    const timer = window.setTimeout(() => setGone(true), 1300);
    return () => window.clearTimeout(timer);
  }, [ready, count]);

  if (gone) return null;

  return (
    <div className={styles.loader} data-done={count === 100} aria-hidden="true">
      <div className={styles.half} />
      <div className={styles.half} />
      <div className={styles.readout}>
        <span className={styles.name}>Aurko Datta</span>
        <span className={styles.bar}>
          <span style={{ transform: `scaleX(${count / 100})` }} />
        </span>
        <span className={styles.count}>{String(count).padStart(3, '0')}</span>
      </div>
    </div>
  );
}
