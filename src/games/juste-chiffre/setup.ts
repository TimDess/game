import { allEstimateItems } from "@/content";
import type { EstimateItem } from "@/content/schema";
import type { GenerationStrategy } from "@/engine/core/generations";
import { selectDeck, youngestPlayer, type DifficultyLevel } from "@/content/select";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createEstimateState, type EstimateState } from "@/engine/mechanics/estimate/reducer";

export interface JusteChiffreRoundInput {
  players: Player[];
  seed: number;
  difficulty?: DifficultyLevel;
  startOffset?: number;
  recentIds?: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
  pool?: readonly EstimateItem[];
}

/** Une valeur à estimer, la même pour toute la table (calée sur le plus jeune joueur). */
export function createJusteChiffreRound(input: JusteChiffreRoundInput): EstimateState | null {
  const rng = createRng(input.seed);
  const [item] = selectDeck(input.pool ?? allEstimateItems(), {
    turnPlayers: [youngestPlayer(input.players)],
    players: input.players,
    rng,
    difficulty: input.difficulty ?? 3,
    recentIds: input.recentIds,
    categories: input.categories,
    generation: input.generation,
  });
  if (!item) return null;
  return createEstimateState(
    input.players,
    {
      id: item.id,
      prompt: item.prompt,
      answer: item.answer,
      unit: item.unit,
      min: item.min,
      max: item.max,
      decimals: item.decimals,
      explanation: item.explanation,
      referenceDate: item.referenceDate,
      sourceUrl: item.sources[0]?.url,
      sourceLabel: item.sources[0]?.label,
    },
    input.startOffset ?? 0,
  );
}
