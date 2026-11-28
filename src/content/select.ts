import { audienceOf, bandMinAge, isRatingAllowed, type ContentRating } from "@/engine/core/age";
import type { Rng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";

/** Niveau choisi par le groupe : 1 très facile → 5 expert. */
export type DifficultyLevel = 1 | 2 | 3 | 4 | 5;

export const DIFFICULTY_LABELS: Record<DifficultyLevel, { label: string; hint: string }> = {
  1: { label: "Très facile", hint: "Parfait avec de jeunes enfants." },
  2: { label: "Facile", hint: "Les classiques que tout le monde connaît." },
  3: { label: "Moyen", hint: "Il faudra réfléchir un peu." },
  4: { label: "Difficile", hint: "Pour les curieux et les habitués." },
  5: { label: "Expert", hint: "Les questions qui font débattre." },
};

/** Légères variations autour du niveau visé, pour garder du rythme. */
const DIFFICULTY_OFFSETS = [0, 1, 0, -1, 0] as const;

/** Ce que la sélection a besoin de savoir d'un contenu, quel que soit le jeu. */
export interface SelectableContent {
  id: string;
  category: string;
  difficulty: number;
  minAge: number;
  rating: ContentRating;
}

export interface SelectOptions {
  /** Le joueur concerné par chaque tirage, dans l'ordre. */
  turnPlayers: readonly Player[];
  /** Tous les joueurs de la tablée (classification commune). */
  players: readonly Player[];
  rng: Rng;
  difficulty: DifficultyLevel;
  /** Identifiants déjà vus récemment, évités si possible. */
  recentIds?: ReadonlySet<string>;
}

/** Niveau visé pour un joueur : un cran plus bas pour les 10 ans et moins. */
export function targetDifficultyFor(player: Player, level: DifficultyLevel): number {
  const age = bandMinAge(player.ageBand);
  return Math.max(1, Math.min(5, level - (age <= 10 ? 1 : 0)));
}

/**
 * Compose une pioche de contenus.
 *
 * Contraintes dures : classification compatible avec toute la tablée, âge minimal
 * compatible avec le joueur concerné, jamais deux fois le même contenu.
 * Préférences : niveau proche de celui visé, contenus non vus récemment,
 * pas deux fois la même catégorie à la suite.
 */
export function selectDeck<T extends SelectableContent>(pool: readonly T[], opts: SelectOptions): T[] {
  const { maxRating } = audienceOf(opts.players);
  const recent = opts.recentIds ?? new Set<string>();
  const shuffled = opts.rng.shuffle(pool.filter((i) => isRatingAllowed(i.rating, maxRating)));
  const used = new Set<string>();
  const deck: T[] = [];
  let lastCategory: string | undefined;

  opts.turnPlayers.forEach((player, turn) => {
    const age = bandMinAge(player.ageBand);
    const wanted = targetDifficultyFor(player, opts.difficulty) + DIFFICULTY_OFFSETS[turn % DIFFICULTY_OFFSETS.length];
    const eligible = shuffled.filter((i) => !used.has(i.id) && i.minAge <= age);
    if (eligible.length === 0) return;
    const score = (i: T) =>
      (recent.has(i.id) ? 100 : 0) + (i.category === lastCategory ? 10 : 0) + Math.abs(i.difficulty - wanted) * 4;
    // Le mélange préalable garantit la variété à score égal (tri stable).
    const best = eligible.slice().sort((a, b) => score(a) - score(b))[0];
    used.add(best.id);
    lastCategory = best.category;
    deck.push(best);
  });
  return deck;
}

/** Joueur « le plus jeune » : sert de référence quand toute la table répond au même contenu. */
export function youngestPlayer(players: readonly Player[]): Player {
  return players.reduce((a, b) => (bandMinAge(b.ageBand) < bandMinAge(a.ageBand) ? b : a));
}
