import { useState } from 'react';
import { Hud } from './components/Hud';
import { Preloader } from './components/Preloader';
import { TopBar } from './components/TopBar';
import { experience } from './content/experience';
import { projects } from './content/projects';
import { GameContext } from './game/GameContext';
import { Game } from './game/Game';
import { useSmoothScroll } from './hooks/useSmoothScroll';
import { Experience } from './sections/Experience';
import { Landing } from './sections/Landing';
import { Print } from './sections/Print';
import { Projects } from './sections/Projects';
import { Stack } from './sections/Stack';
import { Statement } from './sections/Statement';

const statement =
  'I am a computer science student at *McMaster,* graduating in April 2027. I have spent *three co-op terms* on Java and Spring Boot backend teams at CIBC. On my own time I build things to find out how they work: *rollback netcode,* *a webhook relay,* and an audit log the database *refuses to rewrite.*';

export function App() {
  const [game] = useState(() => new Game(experience.length + projects.length));
  useSmoothScroll();

  return (
    <GameContext.Provider value={game}>
      <Preloader />
      <TopBar />
      <main>
        <Landing />
        <Statement label="About" text={statement} />
        <Experience />
        <Stack />
        <Projects />
      </main>
      <Print />
      <Hud />
    </GameContext.Provider>
  );
}
