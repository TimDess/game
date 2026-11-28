import type { GameDefinition } from "../types";

export const justeChiffreDefinition: GameDefinition = {
  id: "juste-chiffre",
  mechanic: "estimate",
  meta: {
    name: "Juste chiffre",
    tagline: "Personne ne sait. Tout le monde estime.",
    oneLineRule: "Chacun écrit son estimation en secret. Le plus proche gagne la manche.",
    color: "butter",
    shape: "tile",
    family: "savoir",
    durationMinutes: 3,
  },
  capabilities: {
    players: { min: 2, max: 20 },
    participation: ["solo"],
    supports: { shared: true, local: false, remote: false },
    offline: true,
    needs: { typing: "short" },
  },
};
