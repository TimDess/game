import { allImpostorPairs } from "@/content";
import type { ImpostorPair } from "@/content/schema";
import type { GenerationStrategy } from "@/engine/core/generations";
import { selectDeck, youngestPlayer, type DifficultyLevel } from "@/content/select";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createDeduceState, type DeduceState, type ImpostorVariant } from "@/engine/mechanics/deduce/reducer";

export function createImposteurRound(input: {
  players: Player[];
  seed: number;
  variant: ImpostorVariant;
  difficulty?: DifficultyLevel;
  startOffset?: number;
  recentIds?: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
  pool?: readonly ImpostorPair[];
}): DeduceState | null {
  const rng = createRng(input.seed);
  const [pair] = selectDeck(input.pool ?? allImpostorPairs(), {
    turnPlayers: [youngestPlayer(input.players)],
    players: input.players,
    rng,
    difficulty: input.difficulty ?? 3,
    recentIds: input.recentIds,
    categories: input.categories,
    generation: input.generation,
  });
  if (!pair) return null;
  return createDeduceState({
    players: input.players,
    contentId: pair.id,
    word: pair.word,
    closeWord: pair.closeWord,
    variant: input.variant,
    impostorIndex: rng.int(input.players.length),
    firstSpeakerIndex: rng.int(input.players.length),
    startOffset: input.startOffset,
  });
}
