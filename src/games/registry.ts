import type { GameId } from "@/engine/core/types";
import { infoIntoxDefinition } from "./info-intox/definition";
import { justeChiffreDefinition } from "./juste-chiffre/definition";
import { quizDefinition } from "./quiz/definition";
import type { GameDefinition } from "./types";

/**
 * Registre des jeux. Ajouter un jeu = l'enregistrer ici avec sa définition.
 * Seuls les jeux réellement jouables y figurent : pas de jeu « vitrine ».
 */
export const GAMES: Record<GameId, GameDefinition> = {
  quiz: quizDefinition,
  "info-intox": infoIntoxDefinition,
  "juste-chiffre": justeChiffreDefinition,
};

export const GAME_LIST: GameDefinition[] = Object.values(GAMES);

export function getGame(id: GameId): GameDefinition {
  return GAMES[id];
}
