import type { EmblemKind } from '../content/projects';
import styles from './Emblem.module.css';

/**
 * A small moving diagram of what each project does. Pure SVG, animated with
 * CSS and SMIL; `data-active` (tile hovered or opened) speeds it up.
 */
export function Emblem({ kind }: { kind: EmblemKind }) {
  return (
    <svg className={styles.emblem} viewBox="0 0 320 180" role="img" aria-hidden="true" data-kind={kind}>
      {kind === 'rays' && <Rays />}
      {kind === 'chain' && <Chain />}
      {kind === 'fanout' && <Fanout />}
      {kind === 'mesh' && <Mesh />}
    </svg>
  );
}

/** Path tracer: rays leave a light, bounce off a sphere and a floor. */
function Rays() {
  const rays = [
    'M52,34 L168,92 L262,40',
    'M52,34 L150,112 L96,150 L20,128',
    'M52,34 L190,104 L300,150',
    'M52,34 L176,84 L226,18',
  ];
  return (
    <>
      <line className={styles.stroke} x1="8" y1="150" x2="312" y2="150" />
      <circle className={styles.solid} cx="176" cy="110" r="38" />
      <circle className={styles.glint} cx="162" cy="96" r="9" />
      {rays.map((d, i) => (
        <path key={d} className={styles.ray} d={d} pathLength={100} style={{ animationDelay: `${i * -0.7}s` }} />
      ))}
      <circle className={styles.lamp} cx="52" cy="34" r="11" />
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
