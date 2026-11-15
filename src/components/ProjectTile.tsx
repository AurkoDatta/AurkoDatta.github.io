import { useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { Project } from '../content/projects';
import type { Beam } from '../light/optics';
import { useInView } from '../hooks/useInView';
import { Emblem } from './Emblem';
import { Reveal } from './Reveal';
import { Seal } from './Seal';
import styles from './ProjectTile.module.css';

interface Props {
  project: Project;
  number: string;
  /** Position in the grid, for staggering the entrance. */
  order: number;
  bench: string;
  needs: Beam;
}

export function ProjectTile({ project, number, order, bench, needs }: Props) {
  const [ref, inView] = useInView<HTMLElement>('0px 0px -8% 0px');
  const cardRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const detailId = useId();

  // The card tilts toward the cursor, and its emblem panel shifts in parallax.
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.setProperty('--tilt-x', `${(-y * 5).toFixed(2)}deg`);
    card.style.setProperty('--tilt-y', `${(x * 6).toFixed(2)}deg`);
    card.style.setProperty('--shift-x', `${(x * -14).toFixed(1)}px`);
    card.style.setProperty('--shift-y', `${(y * -10).toFixed(1)}px`);
    card.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`);
    card.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
  };

  const onLeave = () => {
    const card = cardRef.current;
    if (!card) return;
    for (const p of ['--tilt-x', '--tilt-y', '--shift-x', '--shift-y']) card.style.removeProperty(p);
  };

  return (
    <article
      ref={ref}
      className={styles.tile}
      data-inview={inView}
      data-open={open}
      data-ink={project.ink}
      style={{ '--order': order } as CSSProperties}
    >
      <div ref={cardRef} className={`${styles.card} glass`} onPointerMove={onMove} onPointerLeave={onLeave}>
        <span className={styles.glare} aria-hidden="true" />
        <div className={styles.panel}>
          <div className={styles.emblem}>
            <Emblem kind={project.emblem} />
          </div>
          <span className={styles.count} aria-hidden="true">
            {number}
          </span>
        </div>

        <div className={styles.body}>
          <div className={styles.head}>
            <div>
              <h3 className={styles.title}>{project.title}</h3>
              <p className={styles.subtitle}>{project.subtitle}</p>
            </div>
            <Seal
              id={project.id}
              number={number}
              label={`${project.title}, ${project.subtitle}`}
              bench={bench}
              needs={needs}
              open={open}
              controls={detailId}
              onOpenChange={setOpen}
            />
          </div>

          {project.when && <p className={styles.when}>{project.when}</p>}
          <Reveal className={styles.summary} text={project.summary} delay={0.3 + order * 0.08} />

          <div id={detailId} className={styles.detail} inert={!open}>
            <ul className={styles.detailList}>
              {project.details.map((line, i) => (
                <li key={line} style={{ '--i': i } as CSSProperties}>
                  {line}
                </li>
              ))}
            </ul>
          </div>

          <ul className={styles.stack} aria-label="Built with">
            {project.stack.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          {project.href && (
            <a className={styles.source} href={project.href} target="_blank" rel="noreferrer">
              <span>Source on GitHub</span>
              <span className={styles.arrow} aria-hidden="true">
                ↗
              </span>
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
