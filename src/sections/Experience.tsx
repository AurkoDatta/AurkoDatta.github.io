import { EntryRow } from '../components/EntryRow';
import { SectionHeader } from '../components/SectionHeader';
import { experience } from '../content/experience';
import { Bench } from '../light/Bench';
import { levels } from '../light/levels';
import styles from './Sections.module.css';

const level = levels.experience;

export function Experience() {
  return (
    <section id="experience" className={styles.section} aria-labelledby="experience-heading">
      <SectionHeader id="experience" index="01" heading="Experience" note="Three co-op terms at CIBC" ink="indigo" />
      <Bench level={level} title="Bench 01. Its three rings open the three terms below." />
      <div>
        {experience.map((entry, i) => (
          <EntryRow
            key={entry.id}
            entry={entry}
            number={String(i + 1).padStart(2, '0')}
            bench={level.id}
            needs={level.receptors.find((r) => r.id === entry.id)?.needs ?? 'white'}
          />
        ))}
      </div>
    </section>
  );
}
