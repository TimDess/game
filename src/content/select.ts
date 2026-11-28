import { audienceOf, bandMinAge, isRatingAllowed } from "@/engine/core/age";
import type { Rng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import type { QuizItem } from "./schema";

/** Rythme de difficulté : on alterne facile, moyen et plus corsé. */
const DIFFICULTY_PATTERN: ReadonlyArray<1 | 2 | 3> = [1, 2, 1, 2, 3];

export interface SelectOptions {
  /** Le joueur à qui chaque question sera posée, dans l'ordre. */
  turnPlayers: readonly Player[];
  /** Tous les joueurs de la tablée (pour la classification commune). */
  players: readonly Player[];
  rng: Rng;
  /** Identifiants déjà vus récemment, évités si possible. */
  recentIds?: ReadonlySet<string>;
}

/**
 * Compose la pioche d'une manche de quiz.
 *
 * Contraintes dures : classification compatible avec toute la tablée, et âge minimal
 * compatible avec le joueur qui répond. Préférences : éviter les questions déjà vues,
 * alterner les difficultés, ne pas enchaîner deux fois la même catégorie.
 */
export function selectQuizDeck(pool: readonly QuizItem[], opts: SelectOptions): QuizItem[] {
  const { maxRating } = audienceOf(opts.players);
  const recent = opts.recentIds ?? new Set<string>();
  const shuffled = opts.rng.shuffle(pool.filter((i) => isRatingAllowed(i.rating, maxRating)));
  const used = new Set<string>();
  const deck: QuizItem[] = [];
  let lastCategory: string | undefined;

  opts.turnPlayers.forEach((player, turn) => {
    const age = bandMinAge(player.ageBand);
    const wanted = DIFFICULTY_PATTERN[turn % DIFFICULTY_PATTERN.length];
    const eligible = shuffled.filter((i) => !used.has(i.id) && i.minAge <= age);
    if (eligible.length === 0) return;
    const score = (i: QuizItem) =>
      (recent.has(i.id) ? 100 : 0) +
      (i.category === lastCategory ? 10 : 0) +
      Math.abs(i.difficulty - wanted);
    // Le mélange préalable garantit la variété à score égal (tri stable).
    const best = eligible.slice().sort((a, b) => score(a) - score(b))[0];
    used.add(best.id);
    lastCategory = best.category;
    deck.push(best);
  });
  return deck;
}
