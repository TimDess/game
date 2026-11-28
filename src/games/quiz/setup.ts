import { allQuizItems } from "@/content";
import type { QuizItem } from "@/content/schema";
import type { GenerationStrategy } from "@/engine/core/generations";
import { selectDeck, type DifficultyLevel } from "@/content/select";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createAnswerState, prepareQuestion, type AnswerState } from "@/engine/mechanics/answer/reducer";

export interface QuizRoundInput {
  players: Player[];
  questionsPerPlayer: number;
  timerSeconds: number | null;
  seed: number;
  difficulty?: DifficultyLevel;
  /** Décalage du premier joueur (on tourne d'une manche à l'autre). */
  startOffset?: number;
  recentIds?: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
  /** Injection possible d'une autre bibliothèque (tests, packs perso plus tard). */
  pool?: readonly QuizItem[];
}

/**
 * Prépare une manche de quiz « chacun son tour » : ordre des tours en rotation,
 * pioche adaptée à chaque joueur et au niveau choisi, options mélangées.
 * Entièrement déterministe pour une graine donnée.
 */
export function createQuizRound(input: QuizRoundInput): AnswerState {
  const rng = createRng(input.seed);
  const n = input.players.length;
  const offset = input.startOffset ?? 0;
  const rotated = input.players.map((_, i) => input.players[(i + offset) % n]);
  const turnPlayers: Player[] = [];
  for (let k = 0; k < input.questionsPerPlayer; k++) turnPlayers.push(...rotated);

  const deck = selectDeck(input.pool ?? allQuizItems(), {
    turnPlayers,
    players: input.players,
    rng,
    difficulty: input.difficulty ?? 3,
    recentIds: input.recentIds,
    categories: input.categories,
    generation: input.generation,
  });
  // Si la bibliothèque est trop petite, on raccourcit la manche plutôt que de répéter.
  const turns = deck.map((item, i) => ({ playerId: turnPlayers[i].id, question: prepareQuestion(item, rng) }));
  return createAnswerState({ players: input.players, turns, settings: { timerSeconds: input.timerSeconds } });
}
