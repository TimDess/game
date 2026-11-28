import { allRevealItems } from "@/content";
import type { RevealItem } from "@/content/schema";
import type { GenerationStrategy } from "@/engine/core/generations";
import { selectDeck, youngestPlayer, type DifficultyLevel } from "@/content/select";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createRevealState, type RevealState } from "@/engine/mechanics/reveal/reducer";

export function createQuiSuisJeRound(input: {
  players: Player[];
  cards: number;
  seed: number;
  difficulty?: DifficultyLevel;
  startOffset?: number;
  recentIds?: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
  pool?: readonly RevealItem[];
}): RevealState | null {
  const rng = createRng(input.seed);
  const reference = youngestPlayer(input.players);
  const deck = selectDeck(input.pool ?? allRevealItems(), {
    turnPlayers: Array.from({ length: input.cards }, () => reference),
    players: input.players,
    rng,
    difficulty: input.difficulty ?? 3,
    recentIds: input.recentIds,
    categories: input.categories,
    generation: input.generation,
  });
  if (deck.length === 0) return null;
  return createRevealState(
    input.players,
    deck.map((i) => ({ id: i.id, answer: i.answer, clues: i.clues, sourceUrl: i.sources[0]?.url, sourceLabel: i.sources[0]?.label })),
    input.startOffset ?? 0,
  );
}
