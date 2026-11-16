import type { EmblemKind } from '../content/projects';
import styles from './Emblem.module.css';

/**
 * A small moving diagram of what each project does. Pure SVG, animated with
 * CSS and SMIL; `data-active` (tile hovered or opened) speeds it up.
 */
export function Emblem({ kind }: { kind: EmblemKind }) {
  return (
    <svg className={styles.emblem} viewBox="0 0 320 180" role="img" aria-hidden="true" data-kind={kind}>
      {kind === 'rollback' && <Rollback />}
      {kind === 'chain' && <Chain />}
      {kind === 'fanout' && <Fanout />}
      {kind === 'mesh' && <Mesh />}
    </svg>
  );
}

/**
 * Rollback netcode: a playhead predicts ahead along the frames, the server
 * disagrees, and it jumps back and simulates them again. Above, the predicted
 * figure drifts off the server's outline and is pulled back onto it.
 */
function Rollback() {
  return (
    <>
      <rect className={styles.ghost} x="146" y="26" width="28" height="42" rx="4" />
      <rect className={styles.predicted} x="146" y="26" width="28" height="42" rx="4" />
      <g className={styles.rewind}>
        <path d="M211,104 C198,78 120,78 107,104" />
        <path d="M105,91 l2,13 l12,-5" />
      </g>
      {Array.from({ length: 8 }, (_, i) => (
        <rect key={i} className={styles.frame} x={22 + i * 35} y="112" width="29" height="26" rx="3" />
      ))}
      <rect className={styles.playhead} x="22" y="112" width="29" height="26" rx="3" />
      <line className={styles.stroke} x1="8" y1="152" x2="312" y2="152" />
    </>
  );
}

/** Audit log: blocks linked by hashes; verification walks the chain. */
function Chain() {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i} style={{ animationDelay: `${i * 0.45}s` }} className={styles.block}>
          <rect x={18 + i * 60} y="62" width="44" height="56" />
          <line x1={26 + i * 60} y1="78" x2={54 + i * 60} y2="78" />
          <line x1={26 + i * 60} y1="90" x2={48 + i * 60} y2="90" />
          <line x1={26 + i * 60} y1="102" x2={52 + i * 60} y2="102" />
        </g>
      ))}
      {[0, 1, 2, 3].map((i) => (
        <path key={i} className={styles.link} d={`M${62 + i * 60},90 h16`} />
      ))}
      <path className={styles.cursor} d="M40,40 v12 M34,46 l6,6 l6,-6" />
    </>
  );
}

/** Webhook relay: one event fans out to four endpoints; one of them retries. */
function Fanout() {
  const ends = [30, 70, 110, 150];
  return (
    <>
      {ends.map((y, i) => {
        const d = `M58,90 C140,90 150,${y} 258,${y}`;
        return (
          <g key={y}>
            <path className={i === 2 ? styles.wireRetry : styles.wire} d={d} />
            <circle className={styles.packet} r="5.5">
              <animateMotion dur={i === 2 ? '2.6s' : '1.7s'} begin={`${i * 0.32}s`} repeatCount="indefinite" path={d} />
            </circle>
            <rect className={i === 2 ? styles.endRetry : styles.end} x="258" y={y - 11} width="40" height="22" />
          </g>
        );
      })}
      <rect className={styles.solid} x="16" y="66" width="42" height="48" />
    </>
  );
}

/** Screen sharing: peers in a ring, each connected to every other, frames flowing between them. */
function Mesh() {
  const peers = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    return { x: 160 + Math.cos(a) * 108, y: 90 + Math.sin(a) * 62 };
  });
  const links: [number, number][] = [];
  for (let i = 0; i < peers.length; i++) for (let j = i + 1; j < peers.length; j++) links.push([i, j]);

  return (
    <>
      {links.map(([a, b], i) => {
        const d = `M${peers[a].x},${peers[a].y} L${peers[b].x},${peers[b].y}`;
        return (
          <g key={i}>
            <path className={styles.wire} d={d} />
            {i % 2 === 0 && (
              <circle className={styles.packet} r="3.5">
                <animateMotion dur={`${1.6 + (i % 5) * 0.35}s`} begin={`${(i % 7) * 0.2}s`} repeatCount="indefinite" path={d} />
              </circle>
            )}
          </g>
        );
      })}
      {peers.map((p, i) => (
        <g key={i} className={styles.peer} style={{ animationDelay: `${i * 0.3}s` }}>
          <rect x={p.x - 15} y={p.y - 10} width="30" height="20" rx="3" />
        </g>
      ))}
    </>
  );
}
