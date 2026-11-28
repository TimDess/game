import { allPerformCards } from "@/content";
import { CATEGORIES, type CategoryId } from "@/content/categories";
import type { PerformCard } from "@/content/schema";
import type { GenerationStrategy } from "@/engine/core/generations";
import { selectDeck, youngestPlayer, type DifficultyLevel } from "@/content/select";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createPerformState, type PerformState, type PerformVariant } from "@/engine/mechanics/perform/reducer";

export const PERFORM_VARIANTS: PerformVariant[] = ["describe", "taboo", "mime"];

export const VARIANT_LABELS: Record<PerformVariant, { name: string; rule: string }> = {
  describe: { name: "Description libre", rule: "Décris le mot comme tu veux, sans le dire ni l'épeler." },
  taboo: { name: "Mots interdits", rule: "Décris le mot sans dire les quatre mots interdits. Les autres surveillent !" },
  mime: { name: "Mime", rule: "Aucun mot, aucun son : uniquement des gestes." },
};

export function createFaisLeDevinerRound(input: {
  players: Player[];
  seed: number;
  variant: PerformVariant;
  turnSeconds: number;
  difficulty?: DifficultyLevel;
  startOffset?: number;
  recentIds?: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
  pool?: readonly PerformCard[];
}): PerformState | null {
  const rng = createRng(input.seed);
  const pool = (input.pool ?? allPerformCards()).filter((c) => input.variant !== "mime" || c.mimable);
  // Assez de cartes pour que personne ne tombe à court pendant son tour.
  const size = Math.min(pool.length, input.players.length * 10);
  const reference = youngestPlayer(input.players);
  const deck = selectDeck(pool, {
    turnPlayers: Array.from({ length: size }, () => reference),
    players: input.players,
    rng,
    difficulty: input.difficulty ?? 3,
    recentIds: input.recentIds,
    categories: input.categories,
    generation: input.generation,
  });
  if (deck.length < input.players.length) return null;
  return createPerformState({
    players: input.players,
    variant: input.variant,
    turnSeconds: input.turnSeconds,
    startOffset: input.startOffset,
    deck: deck.map((c) => ({ id: c.id, word: c.word, category: CATEGORIES[c.category as CategoryId]?.label ?? "", forbidden: c.forbidden })),
  });
}
