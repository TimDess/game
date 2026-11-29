import type { GameDefinition } from "../types";

export const blindTestDefinition: GameDefinition = {
  id: "blind-test",
  mechanic: "answer",
  meta: {
    name: "Blind test DJ",
    tagline: "Le DJ passe les morceaux, la table devine.",
    oneLineRule: "Le DJ lance chaque morceau depuis sa propre appli de musique ; le premier qui trouve le titre marque.",
    color: "rose",
    shape: "round",
    family: "soiree",
    durationMinutes: 6,
    inMix: false,
  },
  capabilities: {
    players: { min: 3, max: 20 },
    participation: ["solo"],
    supports: { shared: true, local: true, remote: false },
    offline: true,
    needs: { audio: true, voice: true, typing: "none" },
  },
};
