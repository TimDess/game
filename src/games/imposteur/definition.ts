import type { GameDefinition } from "../types";

export const imposteurDefinition: GameDefinition = {
  id: "imposteur",
  mechanic: "deduce",
  meta: {
    name: "L'Imposteur",
    tagline: "Tout le monde a le même mot. Sauf un.",
    oneLineRule: "Chacun donne un indice sur son mot secret, puis tout le monde désigne l'imposteur.",
    color: "sage",
    shape: "square",
    family: "social",
    durationMinutes: 6,
  },
  capabilities: {
    players: { min: 4, max: 12 },
    participation: ["solo"],
    supports: { shared: true, local: false, remote: false },
    offline: true,
    needs: { voice: true, typing: "none" },
  },
};
