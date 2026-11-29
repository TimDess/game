import type { GameId } from "@/engine/core/types";
import { blindTestDefinition } from "./blind-test/definition";
import { reconnaisLeSonDefinition } from "./reconnais-le-son/definition";
import { chronologieDefinition } from "./chronologie/definition";
import { laMajoriteDefinition } from "./la-majorite/definition";
import { faisLeDevinerDefinition } from "./fais-le-deviner/definition";
import { imposteurDefinition } from "./imposteur/definition";
import { infoIntoxDefinition } from "./info-intox/definition";
import { justeChiffreDefinition } from "./juste-chiffre/definition";
import { quiSuisJeDefinition } from "./qui-suis-je/definition";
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
  "qui-suis-je": quiSuisJeDefinition,
  "fais-le-deviner": faisLeDevinerDefinition,
  imposteur: imposteurDefinition,
  chronologie: chronologieDefinition,
  "la-majorite": laMajoriteDefinition,
  "reconnais-le-son": reconnaisLeSonDefinition,
  "blind-test": blindTestDefinition,
};

export const GAME_LIST: GameDefinition[] = Object.values(GAMES);

export function getGame(id: GameId): GameDefinition {
  return GAMES[id];
}
