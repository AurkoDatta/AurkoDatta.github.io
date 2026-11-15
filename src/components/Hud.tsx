import { useGameState } from '../game/GameContext';
import styles from './Hud.module.css';

const BENCHES = 2;

/** Fixed readout: entries opened by light, and benches solved. */
export function Hud() {
  const { mode, unlocked, total, solved } = useGameState();
  if (mode === 'pending') return null;

  return (
    <aside className={`${styles.hud} glass`} aria-label="Progress">
      <span className={styles.pips} role="img" aria-label={`${solved.size} of ${BENCHES} benches solved`}>
        {Array.from({ length: BENCHES }, (_, i) => (
          <span key={i} className={styles.pip} data-on={i < solved.size} />
        ))}
      </span>
      <span className={styles.count}>
        Lit {String(unlocked.size).padStart(2, '0')} / {String(total).padStart(2, '0')}
      </span>
    </aside>
  );
}
