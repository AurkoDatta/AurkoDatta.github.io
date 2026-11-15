import { ProjectTile } from '../components/ProjectTile';
import { SectionHeader } from '../components/SectionHeader';
import { experience } from '../content/experience';
import { projects } from '../content/projects';
import { Bench } from '../light/Bench';
import { levels } from '../light/levels';
import styles from './Sections.module.css';

const level = levels.projects;

export function Projects() {
  return (
    <section id="projects" className={styles.section} aria-labelledby="projects-heading">
      <SectionHeader id="projects" index="02" heading="Projects" note="Capstone and side projects" ink="brass" />
      <Bench level={level} after={levels.experience.id} title="Bench 02. Four rings, four projects." />
      <div className={styles.grid}>
        {projects.map((project, i) => (
          <ProjectTile
            key={project.id}
            project={project}
            number={String(experience.length + i + 1).padStart(2, '0')}
            order={i}
            bench={level.id}
            needs={level.receptors.find((r) => r.id === project.id)?.needs ?? 'white'}
          />
        ))}
      </div>
    </section>
  );
}
