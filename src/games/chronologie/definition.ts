import type { GameDefinition } from "../types";

export const chronologieDefinition: GameDefinition = {
  id: "chronologie",
  mechanic: "order",
  meta: {
    name: "Chronologie",
    tagline: "Remets l'histoire dans l'ordre.",
    oneLineRule: "Touche les événements du plus ancien au plus récent : chaque événement à la bonne place rapporte des points.",
    color: "peach",
    shape: "tile",
    family: "savoir",
    durationMinutes: 4,
  },
  capabilities: {
    players: { min: 2, max: 12 },
    participation: ["solo"],
    supports: { shared: true, local: false, remote: false },
    offline: true,
    needs: { typing: "none" },
  },
};
