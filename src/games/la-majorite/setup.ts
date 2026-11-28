import { allPollItems } from "@/content";
import type { PollItem } from "@/content/schema";
import { selectDeck, youngestPlayer, type DifficultyLevel } from "@/content/select";
import type { GenerationStrategy } from "@/engine/core/generations";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createPollState, type PollState } from "@/engine/mechanics/poll/reducer";

export interface LaMajoriteRoundInput {
  players: Player[];
  questions: number;
  seed: number;
  difficulty?: DifficultyLevel;
  recentIds?: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
  pool?: readonly PollItem[];
}

/** Toute la table répond aux mêmes questions : on se cale sur le plus jeune joueur. */
export function createLaMajoriteRound(input: LaMajoriteRoundInput): PollState | null {
  const rng = createRng(input.seed);
  const reference = youngestPlayer(input.players);
  const deck = selectDeck(input.pool ?? allPollItems(), {
    turnPlayers: Array.from({ length: input.questions }, () => reference),
    players: input.players,
    rng,
    difficulty: input.difficulty ?? 3,
    recentIds: input.recentIds,
    categories: input.categories,
    generation: input.generation,
  });
  if (deck.length === 0) return null;
  return createPollState(
    input.players,
    deck.map((q) => ({ id: q.id, prompt: q.prompt, options: q.options.slice() })),
  );
}
