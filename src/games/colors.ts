import type { AvatarColor } from "@/engine/core/types";
import type { GameColor } from "./types";

/** Couleur d'un jeu traduite en couleur de pion (identité visuelle de chaque jeu). */
export const GAME_TOKEN_COLOR: Record<GameColor, AvatarColor> = {
  violet: "lilac",
  apricot: "apricot",
  sage: "sage",
  rose: "rose",
  sky: "sky",
  butter: "butter",
  peach: "peach",
  mint: "mint",
};
