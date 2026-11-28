/**
 * Catégories de la bibliothèque. Liste extensible : ajouter une entrée ici suffit
 * pour qu'elle soit acceptée par la validation des contenus.
 */
export const CATEGORIES = {
  culture: { label: "Culture générale" },
  music: { label: "Musique" },
  cinema: { label: "Cinéma" },
  series: { label: "Séries" },
  animation: { label: "Animation" },
  videogames: { label: "Jeux vidéo" },
  sport: { label: "Sport" },
  motorsport: { label: "Sport automobile" },
  history: { label: "Histoire" },
  geography: { label: "Géographie" },
  food: { label: "Gastronomie" },
  animals: { label: "Animaux" },
  science: { label: "Sciences" },
  tech: { label: "Technologies" },
  internet: { label: "Internet" },
  expressions: { label: "Expressions françaises" },
  daily: { label: "Vie quotidienne" },
  art: { label: "Art et création" },
  fashion: { label: "Mode" },
} as const;

export type CategoryId = keyof typeof CATEGORIES;
export const CATEGORY_IDS = Object.keys(CATEGORIES) as [CategoryId, ...CategoryId[]];

export const DECADES = ["1960s", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s"] as const;
export type Decade = (typeof DECADES)[number];
