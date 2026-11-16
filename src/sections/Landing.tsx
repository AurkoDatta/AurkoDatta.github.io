import { useEffect, useRef } from 'react';
import { LinkRow } from '../components/LinkRow';
import { links } from '../content/links';
import { useGame, useGameState } from '../game/GameContext';
import { FluidType } from '../gl/FluidType';
import styles from './Landing.module.css';

export function Landing() {
  const game = useGame();
  const { mode } = useGameState();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const name = nameRef.current;
    if (!canvas || !name) return;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      game.setMode('still');
      return;
    }

    let cancelled = false;
    let fluid: FluidType | null = null;

    // The name is rasterised from the display face, so wait until it has loaded.
    const { fontWeight, fontSize, fontFamily } = getComputedStyle(name);
    document.fonts
      .load(`${fontWeight} ${fontSize} ${fontFamily}`, 'AURKODATTA')
      .catch(() => undefined)
      .then(() => {
        if (cancelled) return;
        try {
          fluid = new FluidType({
            canvas,
            source: name,
            onReady: () => game.setMode('live'),
            onFrame: (dt) => game.update(dt),
          });
          game.attach(fluid);
          fluid.start();
        } catch {
          game.setMode('still');
        }
      });

    return () => {
      cancelled = true;
      game.attach(null);
      fluid?.dispose();
    };
  }, [game]);

  return (
    <section id="top" className={styles.landing} data-mode={mode}>
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />

      <div className={styles.center}>
        <p className={`${styles.chip} glass`}>
          <span className={styles.dot} />
          <span>Computer Science, McMaster University</span>
          <span className={styles.sep} />
          <span>Graduating April 2027</span>
        </p>
        <h1 ref={nameRef} className={styles.name} aria-label="Aurko Datta">
          <span data-word data-color="--indigo" className={styles.first}>
            Aurko
          </span>
          <span data-word data-color="--rust" className={styles.last}>
            Datta
          </span>
        </h1>
        <LinkRow links={links} mode={mode} />
      </div>

      <a className={styles.scroll} href="#experience" aria-label="Scroll to experience">
        <span />
      </a>

      {mode !== 'pending' && (
        <p className={`${styles.brief} glass`}>
          <span className={styles.item}>
            <span className={styles.step}>1</span>
            Two benches of glass below
          </span>
          <span className={styles.item}>
            <span className={styles.step}>2</span>
            Bend and split the light
          </span>
          <span className={styles.item}>
            <span className={styles.step}>3</span>
            Light every ring to open the page
          </span>
        </p>
      )}
    </section>
  );
}
