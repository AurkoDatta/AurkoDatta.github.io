import { useEffect, useRef, useState } from 'react';
import { links } from '../content/links';
import { useGame, useGameState } from '../game/GameContext';
import { renderPoster } from '../game/poster';
import { useInView } from '../hooks/useInView';
import { levels } from '../light/levels';
import styles from './Print.module.css';

/**
 * End of the page. Shows the print developing as seals are stamped; once all
 * of them are, it can be saved as a PNG.
 */
export function Print() {
  const game = useGame();
  const { solved, unlocked, revision } = useGameState();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ref, inView] = useInView<HTMLElement>('0px 0px 0px 0px');
  const [serial, setSerial] = useState('');
  // Saving needs both benches solved by hand: a skipped bench has no beam to print.
  const drawn = Object.values(levels).filter((l) => game.recordOf(l.id)?.segments).length;
  const complete = drawn === Object.keys(levels).length;

  // Redraw when a bench changes, once the section has been seen and the
  // display faces are ready to be used on a canvas.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !inView) return;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) setSerial(renderPoster(canvas, game));
    });
    return () => {
      cancelled = true;
    };
  }, [game, revision, inView]);

  const save = () => {
    canvasRef.current?.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aurko-datta-print-${serial.toLowerCase()}.png`;
      a.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  };

  return (
    <footer id="print" ref={ref} className={styles.print} data-inview={inView} data-ink="rust">
      <div className={styles.text}>
        <p className={styles.index}>03</p>
        <h2 className={styles.heading}>
          Print
        </h2>
        <p className={styles.status} aria-live="polite">
          {complete
            ? 'Both benches solved. This print is the path your light took, and it is yours to keep.'
            : drawn === 1
              ? 'One bench solved. Solve the other by hand and this print can be saved.'
              : 'Each bench you solve by hand is printed here with the path your light took. Solve both to save it.'}
        </p>
        <div className={styles.actions}>
          <button type="button" className={styles.save} onClick={save} disabled={!complete}>
            Save print <span aria-hidden="true">↓</span>
          </button>
          {(unlocked.size > 0 || solved.size > 0 || drawn > 0) && (
            <button type="button" className={styles.reset} onClick={() => game.reset()}>
              Start over
            </button>
          )}
        </div>

        <nav className={styles.links} aria-label="Links">
          {links.map((link) => (
            <a key={link.label} href={link.href} target="_blank" rel="noreferrer">
              {link.label} <span aria-hidden="true">↗</span>
            </a>
          ))}
        </nav>
        <p className={styles.colophon}>© 2026 Aurko Datta</p>
      </div>

      <div className={`${styles.frame} glass`} data-complete={complete}>
        <canvas ref={canvasRef} className={styles.canvas} aria-label="Print of the light paths on both benches" role="img" />
      </div>
    </footer>
  );
}
