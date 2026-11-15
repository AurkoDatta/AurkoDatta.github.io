import { type PointerEvent } from 'react';
import gsap from 'gsap';
import type { SiteLink } from '../content/links';
import type { RenderMode } from '../game/Game';
import styles from './LinkRow.module.css';

interface Props {
  links: SiteLink[];
  mode: RenderMode;
}

export function LinkRow({ links, mode }: Props) {
  // The fill grows from the point where the pointer crossed the edge.
  const setOrigin = (e: PointerEvent<HTMLAnchorElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--y', `${e.clientY - rect.top}px`);
  };

  const onMove = (e: PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== 'mouse' || mode !== 'live') return;
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - (rect.left + rect.width / 2);
    const y = e.clientY - (rect.top + rect.height / 2);
    gsap.to(el, { x: x * 0.14, y: y * 0.2, duration: 0.5, ease: 'power3.out' });
  };

  const onLeave = (e: PointerEvent<HTMLAnchorElement>) => {
    setOrigin(e);
    gsap.to(e.currentTarget, { x: 0, y: 0, duration: 0.7, ease: 'power3.out' });
  };

  return (
    <nav className={styles.row} data-mode={mode} aria-label="Links">
      {links.map((link, i) => (
        <a
          key={link.label}
          className={`${styles.link} glass`}
          style={{ '--i': i } as React.CSSProperties}
          href={link.href}
          target="_blank"
          rel="noreferrer"
          onPointerEnter={setOrigin}
          onPointerMove={onMove}
          onPointerLeave={onLeave}
        >
          <span className={styles.mask}>
            <span className={styles.label}>
              {link.label}
              <span className={styles.arrow} aria-hidden="true">
                ↗
              </span>
            </span>
          </span>
        </a>
      ))}
    </nav>
  );
}
