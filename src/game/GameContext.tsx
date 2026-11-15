import { createContext, useContext, useSyncExternalStore } from 'react';
import type { Game, GameState } from './Game';

export const GameContext = createContext<Game | null>(null);

export function useGame(): Game {
  const game = useContext(GameContext);
  if (!game) throw new Error('useGame must be used inside GameContext');
  return game;
}

export function useGameState(): GameState {
  const game = useGame();
  return useSyncExternalStore(game.subscribe, game.getState);
}
