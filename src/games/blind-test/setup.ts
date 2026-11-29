import { allSongItems } from "@/content";
import { selectDeck, youngestPlayer, type DifficultyLevel } from "@/content/select";
import type { GenerationStrategy } from "@/engine/core/generations";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createHostState, type HostState } from "@/engine/mechanics/host/reducer";

export interface SongRoundItem {
  id: string;
  title: string;
  artist: string;
  year: number;
}

/** Blind test « DJ » sur un seul téléphone : le DJ (tournant) tient le téléphone et ne marque pas. */
export function createBlindTestRound(input: {
  players: Player[];
  count: number;
  seed: number;
  difficulty?: DifficultyLevel;
  djIndex: number;
  recentIds?: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
}): HostState<SongRoundItem> | null {
  const dj = input.players[input.djIndex % input.players.length];
  const guessers = input.players.filter((p) => p.id !== dj.id);
  const reference = youngestPlayer(guessers);
  const deck = selectDeck(allSongItems(), {
    turnPlayers: Array.from({ length: input.count }, () => reference),
    players: input.players,
    rng: createRng(input.seed),
    difficulty: input.difficulty ?? 3,
    recentIds: input.recentIds,
    generation: input.generation,
  });
  if (deck.length === 0) return null;
  return createHostState(input.players, deck.map((s) => ({ id: s.id, title: s.title, artist: s.artist, year: s.year })), dj.id);
}
