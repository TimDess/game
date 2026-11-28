import { fr, type Messages } from "./fr";

export { pl } from "./fr";
export type { Messages };

/** Langues disponibles. Ajouter une langue : un fichier qui respecte `Messages`, puis l'enregistrer ici. */
export const MESSAGES = { fr } satisfies Record<string, Messages>;
export type Locale = keyof typeof MESSAGES;
export const DEFAULT_LOCALE: Locale = "fr";

/**
 * Textes de l'interface dans la langue courante. Une seule langue pour l'instant :
 * le choix de langue (préférence ou navigateur) viendra avec la deuxième langue.
 */
export const t: Messages = MESSAGES[DEFAULT_LOCALE];
