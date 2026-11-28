import { allChronoSets } from "@/content";
import type { ChronoSet } from "@/content/schema";
import { selectDeck, type DifficultyLevel } from "@/content/select";
import type { GenerationStrategy } from "@/engine/core/generations";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createOrderState, presentOrder, type OrderState } from "@/engine/mechanics/order/reducer";

export interface ChronologieRoundInput {
  players: Player[];
  setsPerPlayer: number;
  seed: number;
  difficulty?: DifficultyLevel;
  startOffset?: number;
  recentIds?: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
  pool?: readonly ChronoSet[];
}

/** Une série par joueur et par tour, adaptée à son âge ; l'ordre d'affichage est mélangé. */
export function createChronologieRound(input: ChronologieRoundInput): OrderState | null {
  const rng = createRng(input.seed);
  const n = input.players.length;
  const offset = input.startOffset ?? 0;
  const rotated = input.players.map((_, i) => input.players[(i + offset) % n]);
  const turnPlayers: Player[] = [];
  for (let k = 0; k < input.setsPerPlayer; k++) turnPlayers.push(...rotated);
  const deck = selectDeck(input.pool ?? allChronoSets(), {
    turnPlayers,
    players: input.players,
    rng,
    difficulty: input.difficulty ?? 3,
    recentIds: input.recentIds,
    categories: input.categories,
    generation: input.generation,
  });
  if (deck.length === 0) return null;
  return createOrderState(
    input.players,
    deck.map((item, i) => ({
      playerId: turnPlayers[i].id,
      set: {
        id: item.id,
        prompt: item.prompt,
        events: item.events.map((e) => ({ label: e.label, year: e.year })),
        presented: presentOrder(item.events.length, rng),
        explanation: item.explanation,
        sourceUrl: item.sources[0]?.url,
        sourceLabel: item.sources[0]?.label,
      },
    })),
  );
}
