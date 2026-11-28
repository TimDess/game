import { allStatementItems } from "@/content";
import type { StatementItem } from "@/content/schema";
import type { GenerationStrategy } from "@/engine/core/generations";
import { selectDeck, youngestPlayer, type DifficultyLevel } from "@/content/select";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createTableState, type TableState } from "@/engine/mechanics/answer/table";

export interface InfoIntoxRoundInput {
  players: Player[];
  statements: number;
  seed: number;
  difficulty?: DifficultyLevel;
  recentIds?: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
  pool?: readonly StatementItem[];
}

/** Toute la table répond aux mêmes affirmations : on se cale sur le plus jeune joueur. */
export function createInfoIntoxRound(input: InfoIntoxRoundInput): TableState {
  const rng = createRng(input.seed);
  const reference = youngestPlayer(input.players);
  const deck = selectDeck(input.pool ?? allStatementItems(), {
    turnPlayers: Array.from({ length: input.statements }, () => reference),
    players: input.players,
    rng,
    difficulty: input.difficulty ?? 3,
    recentIds: input.recentIds,
    categories: input.categories,
    generation: input.generation,
  });
  return createTableState(
    input.players,
    deck.map((s) => ({
      id: s.id,
      statement: s.statement,
      isTrue: s.isTrue,
      explanation: s.explanation,
      sourceUrl: s.sources[0]?.url,
      sourceLabel: s.sources[0]?.label,
    })),
  );
}
