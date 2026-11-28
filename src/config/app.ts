/**
 * Configuration centrale de l'application.
 * Le nom est PROVISOIRE : il ne doit apparaître nulle part ailleurs en dur.
 */
export const APP = {
  name: "Grand Bazar",
  /** Nom en minuscules utilisé par le logo (lettres « en vrac »). */
  wordmark: "grand bazar",
  tagline: "Le jeu qui s'adapte aux personnes autour de la table.",
  description:
    "Une boîte de jeux de société sur téléphone, pour jouer entre amis, en couple ou en famille. Gratuit, sans compte, sans publicité.",
  locale: "fr",
} as const;

/** Limites du mode « un seul téléphone » (Phase 1). */
export const LOCAL_PARTY_LIMITS = {
  minPlayers: 2,
  maxPlayers: 8,
  maxNameLength: 16,
} as const;
