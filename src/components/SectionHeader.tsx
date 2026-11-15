import type { CSSProperties } from 'react';
import type { InkColor } from '../game/Game';
import { useInView } from '../hooks/useInView';
import styles from './SectionHeader.module.css';

interface Props {
  id: string;
  index: string;
  heading: string;
  note: string;
  /** The section's accent. */
  ink: InkColor;
}

/** A section's title: index, note, and a large heading. */
export function SectionHeader({ id, index, heading, note, ink }: Props) {
  const [ref, inView] = useInView<HTMLElement>('0px 0px -18% 0px');

  return (
    <header ref={ref} className={styles.header} data-inview={inView} data-ink={ink}>
      <p className={styles.meta}>
        <span className={styles.index}>{index}</span>
        <span className={styles.line} />
        <span>{note}</span>
      </p>

      <h2 id={`${id}-heading`} className={styles.heading} aria-label={heading}>
        {[...heading].map((char, i) => (
          <span key={i} aria-hidden="true" style={{ '--i': i } as CSSProperties}>
            {char}
          </span>
        ))}
      </h2>

    </header>
  );
}
