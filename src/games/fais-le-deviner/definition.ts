import type { GameDefinition } from "../types";

export const faisLeDevinerDefinition: GameDefinition = {
  id: "fais-le-deviner",
  mechanic: "perform",
  meta: {
    name: "Fais-le deviner",
    tagline: "Décris, contourne, mime.",
    oneLineRule: "Chacun son tour, fais deviner un maximum de mots avant la fin du chrono.",
    color: "apricot",
    shape: "round",
    family: "soiree",
    durationMinutes: 5,
  },
  capabilities: {
    players: { min: 3, max: 20 },
    participation: ["solo"],
    supports: { shared: true, local: false, remote: false },
    offline: true,
    needs: { voice: true, gestures: true, typing: "none" },
  },
};
