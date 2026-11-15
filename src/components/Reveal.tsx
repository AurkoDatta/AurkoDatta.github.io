import type { CSSProperties } from 'react';
import { useInView } from '../hooks/useInView';
import styles from './Reveal.module.css';

interface Props {
  text: string;
  as?: 'p' | 'span';
  className?: string;
  /** Seconds before the first word starts. */
  delay?: number;
}

/** Text that comes into focus word by word when it scrolls into view. */
export function Reveal({ text, as: Tag = 'p', className, delay = 0 }: Props) {
  const [ref, inView] = useInView<HTMLElement>();
  const words = text.split(' ');

  return (
    <Tag
      // The ref type differs per tag; both are HTMLElements.
      ref={ref as never}
      className={`${styles.reveal} ${className ?? ''}`}
      data-inview={inView}
      aria-label={text}
      style={{ '--delay': `${delay}s` } as CSSProperties}
    >
      {words.map((word, i) => (
        <span key={i} aria-hidden="true" style={{ '--i': i } as CSSProperties}>
          {word}
          {i < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </Tag>
  );
}
