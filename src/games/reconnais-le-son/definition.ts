import type { GameDefinition } from "../types";

export const reconnaisLeSonDefinition: GameDefinition = {
  id: "reconnais-le-son",
  mechanic: "answer",
  meta: {
    name: "Reconnais le son",
    tagline: "Ouvrez grand les oreilles.",
    oneLineRule: "Le téléphone joue un son : animal, instrument ou bruit du quotidien. Le premier qui le reconnaît marque.",
    color: "sky",
    shape: "tile",
    family: "savoir",
    durationMinutes: 3,
  },
  capabilities: {
    players: { min: 2, max: 20 },
    participation: ["solo"],
    supports: { shared: true, local: true, remote: true },
    offline: true,
    needs: { audio: true, voice: true, typing: "none" },
  },
};
