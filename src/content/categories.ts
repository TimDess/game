import type { AvatarColor, AvatarShape } from "@/engine/core/types";

/**
 * Catégories de la bibliothèque. Chacune a une couleur et une forme de pion
 * (l'identité ne repose jamais sur la couleur seule : le libellé est toujours affiché). Liste extensible : ajouter une entrée ici suffit
 * pour qu'elle soit acceptée par la validation des contenus.
 */
export const CATEGORIES = {
  culture: { color: "lilac", shape: "round", label: "Culture générale" },
  music: { color: "rose", shape: "arch", label: "Musique" },
  cinema: { color: "butter", shape: "tile", label: "Cinéma" },
  series: { color: "peach", shape: "square", label: "Séries" },
  animation: { color: "mint", shape: "round", label: "Animation" },
  videogames: { color: "sky", shape: "square", label: "Jeux vidéo" },
  sport: { color: "sage", shape: "round", label: "Sport" },
  motorsport: { color: "apricot", shape: "tile", label: "Sport automobile" },
  history: { color: "peach", shape: "arch", label: "Histoire" },
  geography: { color: "sky", shape: "round", label: "Géographie" },
  food: { color: "apricot", shape: "arch", label: "Gastronomie" },
  animals: { color: "sage", shape: "arch", label: "Animaux" },
  science: { color: "lilac", shape: "tile", label: "Sciences" },
  tech: { color: "sky", shape: "tile", label: "Technologies" },
  internet: { color: "rose", shape: "square", label: "Internet" },
  expressions: { color: "butter", shape: "arch", label: "Expressions françaises" },
  daily: { color: "mint", shape: "square", label: "Vie quotidienne" },
  art: { color: "rose", shape: "round", label: "Art et création" },
  fashion: { color: "lilac", shape: "arch", label: "Mode" },
} as const satisfies Record<string, { color: AvatarColor; shape: AvatarShape; label: string }>;

export type CategoryId = keyof typeof CATEGORIES;
export const CATEGORY_IDS = Object.keys(CATEGORIES) as [CategoryId, ...CategoryId[]];

export const DECADES = ["1960s", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s"] as const;
export type Decade = (typeof DECADES)[number];
