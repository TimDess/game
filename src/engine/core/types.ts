/** Types partagés par tout le moteur. Aucune dépendance à React ou au réseau. */

export type PlayerId = string;

export const AVATAR_SHAPES = ["round", "square", "arch", "tile"] as const;
export type AvatarShape = (typeof AVATAR_SHAPES)[number];

export const AVATAR_COLORS = [
  "apricot",
  "sage",
  "rose",
  "sky",
  "butter",
  "lilac",
  "peach",
  "mint",
] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];

export interface Avatar {
  shape: AvatarShape;
  color: AvatarColor;
}

export const AGE_BANDS = [
  { id: "6-10", min: 6, max: 10 },
  { id: "11-14", min: 11, max: 14 },
  { id: "15-17", min: 15, max: 17 },
  { id: "18-25", min: 18, max: 25 },
  { id: "26-40", min: 26, max: 40 },
  { id: "41-55", min: 41, max: 55 },
  { id: "56-70", min: 56, max: 70 },
  { id: "71+", min: 71, max: 120 },
] as const;
export type AgeBandId = (typeof AGE_BANDS)[number]["id"];

export interface Player {
  id: PlayerId;
  name: string;
  avatar: Avatar;
  /** Facultatif : l'âge n'est jamais obligatoire. */
  ageBand?: AgeBandId;
}

/** Résultat d'une action appliquée par un reducer. */
export type ReduceResult<S> =
  | { ok: true; state: S }
  | { ok: false; error: string };

/** Contexte injecté dans chaque action : le temps vient de l'extérieur. */
export interface ActionContext {
  now: number;
}

export type GameId = "quiz" | "info-intox" | "juste-chiffre" | "qui-suis-je" | "fais-le-deviner" | "imposteur" | "chronologie" | "la-majorite" | "blind-test" | "reconnais-le-son";
export type MechanicId =
  | "answer"
  | "estimate"
  | "order"
  | "reveal"
  | "perform"
  | "deduce"
  | "write-vote"
  | "poll"
  | "draw";

export type Support = "shared" | "local" | "remote";
export type Participation = "solo" | "teams" | "coop";
