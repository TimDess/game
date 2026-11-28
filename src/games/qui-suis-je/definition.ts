import type { GameDefinition } from "../types";

export const quiSuisJeDefinition: GameDefinition = {
  id: "qui-suis-je",
  mechanic: "reveal",
  meta: {
    name: "Qui suis-je ?",
    tagline: "Les indices tombent un à un.",
    oneLineRule: "Un lecteur lit les indices un par un. Le premier qui trouve marque : plus c'est tôt, plus ça rapporte.",
    color: "rose",
    shape: "arch",
    family: "savoir",
    durationMinutes: 4,
  },
  capabilities: {
    players: { min: 3, max: 20 },
    participation: ["solo"],
    supports: { shared: true, local: false, remote: false },
    offline: true,
    needs: { voice: true, typing: "none" },
  },
};
