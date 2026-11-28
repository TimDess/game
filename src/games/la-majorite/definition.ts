import type { GameDefinition } from "../types";

export const laMajoriteDefinition: GameDefinition = {
  id: "la-majorite",
  mechanic: "poll",
  meta: {
    name: "La majorité",
    tagline: "Pense comme la tablée.",
    oneLineRule: "Pas de bonne réponse : au signal, chacun montre son choix avec les doigts. Ceux qui ont choisi comme la majorité marquent.",
    color: "mint",
    shape: "square",
    family: "social",
    durationMinutes: 3,
  },
  capabilities: {
    players: { min: 3, max: 20 },
    participation: ["solo"],
    supports: { shared: true, local: false, remote: false },
    offline: true,
    needs: { gestures: true, typing: "none" },
  },
};
