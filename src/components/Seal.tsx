import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { useGame, useGameState } from '../game/GameContext';
import type { Beam } from '../light/optics';
import styles from './Seal.module.css';

interface Props {
  id: string;
  number: string;
  /** What this seal belongs to, for assistive tech. */
  label: string;
  /** The bench whose receptor opens this entry. */
  bench: string;
  /** The colour of light its receptor needs. */
  needs: Beam;
  open: boolean;
  controls: string;
  onOpenChange: (open: boolean) => void;
}

/**
 * The page-side end of a receptor. Dark until its receptor on the bench is
 * lit; then it sets in that light's colour, opens its entry, and becomes a
 * plain show/hide toggle. Clicked while dark, it takes the visitor to the bench.
 */
export function Seal({ id, number, label, bench, needs, open, controls, onOpenChange }: Props) {
  const game = useGame();
  const { unlocked } = useGameState();
  const [nudge, setNudge] = useState(false);
  const beam = unlocked.get(id);
  const wasLit = useRef(Boolean(beam));

  // Open the entry at the moment its receptor is first lit.
  useEffect(() => {
    if (beam && !wasLit.current) onOpenChange(true);
    wasLit.current = Boolean(beam);
  }, [beam, onOpenChange]);

  const onClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (beam) {
      onOpenChange(!open);
      return;
    }
    // detail === 0 means the keyboard or assistive tech activated it: open directly.
    if (e.detail === 0) {
      game.open([{ id, beam: needs }]);
      return;
    }
    setNudge(true);
    window.setTimeout(() => setNudge(false), 500);
    document.getElementById(`bench-${bench}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const action = !beam ? 'Locked. Light its receptor on the bench, or press Enter to open' : open ? 'Hide details' : 'Show details';

  return (
    <button
      type="button"
      className={styles.seal}
      data-seal-id={id}
      data-seal-number={number}
      data-stamped={Boolean(beam)}
      data-ink={beam ?? needs}
      data-dry={nudge}
      aria-expanded={open}
      aria-controls={controls}
      aria-label={`${action}: ${label}`}
      onClick={onClick}
    >
      <span className={styles.ring} aria-hidden="true" />
      <span className={styles.burst} aria-hidden="true" />
      <span className={styles.fill} aria-hidden="true" />
      <span className={styles.number} aria-hidden="true">
        {number}
      </span>
    </button>
  );
}
