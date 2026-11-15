import { useId, useState, type CSSProperties } from 'react';
import type { Entry } from '../content/experience';
import type { Beam } from '../light/optics';
import { useInView } from '../hooks/useInView';
import { Reveal } from './Reveal';
import { Seal } from './Seal';
import styles from './EntryRow.module.css';

interface Props {
  entry: Entry;
  /** Running number across the whole page, shown in the seal. */
  number: string;
  bench: string;
  needs: Beam;
}

export function EntryRow({ entry, number, bench, needs }: Props) {
  const [ref, inView] = useInView<HTMLElement>();
  const [open, setOpen] = useState(false);
  const detailId = useId();

  return (
    <article ref={ref} className={styles.row} data-inview={inView} data-open={open} data-ink={needs}>
      <span className={styles.glow} aria-hidden="true" />
      <div className={styles.seal}>
        <Seal
          id={entry.id}
          number={number}
          label={`${entry.title}, ${entry.subtitle}`}
          bench={bench}
          needs={needs}
          open={open}
          controls={detailId}
          onOpenChange={setOpen}
        />
      </div>

      <div className={styles.margin}>
        {entry.when && <p className={styles.when}>{entry.when}</p>}
        <ul className={styles.stack} aria-label="Built with">
          {entry.stack.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className={styles.body}>
        <h3 className={styles.title}>{entry.title}</h3>
        <p className={styles.subtitle}>{entry.subtitle}</p>
        <Reveal className={styles.summary} text={entry.summary} delay={0.25} />

        <div id={detailId} className={styles.detail} inert={!open}>
          <ul className={styles.detailList}>
            {entry.details.map((line, i) => (
              <li key={line} style={{ '--i': i } as CSSProperties}>
                {line}
              </li>
            ))}
          </ul>
        </div>

        {entry.href && (
          <a className={styles.source} href={entry.href} target="_blank" rel="noreferrer">
            Source on GitHub <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
    </article>
  );
}
