import { allSoundItems } from "@/content";
import type { SoundItem } from "@/content/schema";
import { selectDeck, youngestPlayer, type DifficultyLevel } from "@/content/select";
import type { GenerationStrategy } from "@/engine/core/generations";
import { createRng, type Rng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createHostState, type HostState } from "@/engine/mechanics/host/reducer";

export interface SoundRoundItem {
  id: string;
  file: string;
  options: string[];
  answerIndex: number;
  credit: SoundItem["credit"];
}

/** Options mélangées avec la graine (la bonne réponse change de place). */
export function prepareSound(item: SoundItem, rng: Rng): SoundRoundItem {
  const order = rng.shuffle(item.options.map((_, i) => i));
  return { id: item.id, file: item.file, options: order.map((i) => item.options[i]), answerIndex: order.indexOf(item.answerIndex), credit: item.credit };
}

/** Reconnais le son sur un seul téléphone : le téléphone joue le son, la table répond à voix haute. */
export function createReconnaisLeSonRound(input: {
  players: Player[];
  count: number;
  seed: number;
  difficulty?: DifficultyLevel;
  recentIds?: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
}): HostState<SoundRoundItem> | null {
  const rng = createRng(input.seed);
  const reference = youngestPlayer(input.players);
  const deck = selectDeck(allSoundItems(), {
    turnPlayers: Array.from({ length: input.count }, () => reference),
    players: input.players,
    rng,
    difficulty: input.difficulty ?? 3,
    recentIds: input.recentIds,
    categories: input.categories,
    generation: input.generation,
  });
  if (deck.length === 0) return null;
  return createHostState(input.players, deck.map((s) => prepareSound(s, rng)), null);
}
