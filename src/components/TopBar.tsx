import styles from './TopBar.module.css';

const sections = [
  { href: '#experience', label: 'Experience' },
  { href: '#projects', label: 'Projects' },
  { href: '#print', label: 'Print' },
];

/** Fixed bar: monogram, section links on glass, and a scroll progress line. */
export function TopBar() {
  return (
    <header className={styles.bar}>
      <a className={`${styles.mark} glass`} href="#top" aria-label="Aurko Datta, back to top">
        AD
      </a>

      <nav className={`${styles.nav} glass`} aria-label="Sections">
        {sections.map((s) => (
          <a key={s.href} href={s.href}>
            <span data-text={s.label}>{s.label}</span>
          </a>
        ))}
      </nav>

      <span className={styles.progress} aria-hidden="true" />
    </header>
  );
}
