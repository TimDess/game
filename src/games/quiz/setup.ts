import { allQuizItems } from "@/content";
import { selectQuizDeck } from "@/content/select";
import type { QuizItem } from "@/content/schema";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createAnswerState, prepareQuestion, type AnswerState } from "@/engine/mechanics/answer/reducer";

export interface QuizRoundInput {
  players: Player[];
  questionsPerPlayer: number;
  timerSeconds: number | null;
  seed: number;
  recentIds?: ReadonlySet<string>;
  /** Injection possible d'une autre bibliothèque (tests, packs perso plus tard). */
  pool?: readonly QuizItem[];
}

/**
 * Prépare une manche de quiz « chacun son tour » : ordre des tours en rotation,
 * pioche adaptée à chaque joueur, options mélangées. Entièrement déterministe pour une graine.
 */
export function createQuizRound(input: QuizRoundInput): AnswerState {
  const rng = createRng(input.seed);
  const turnPlayers: Player[] = [];
  for (let k = 0; k < input.questionsPerPlayer; k++) turnPlayers.push(...input.players);

  const deck = selectQuizDeck(input.pool ?? allQuizItems(), {
    turnPlayers,
    players: input.players,
    rng,
    recentIds: input.recentIds,
  });
  // Si la bibliothèque est trop petite, on raccourcit la manche plutôt que de répéter.
  const turns = deck.map((item, i) => ({ playerId: turnPlayers[i].id, question: prepareQuestion(item, rng) }));
  return createAnswerState({ players: input.players, turns, settings: { timerSeconds: input.timerSeconds } });
}
