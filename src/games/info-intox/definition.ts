import type { GameDefinition } from "../types";

export const infoIntoxDefinition: GameDefinition = {
  id: "info-intox",
  mechanic: "answer",
  meta: {
    name: "Info ou intox",
    tagline: "Vrai ou faux, tous en même temps.",
    oneLineRule: "On lit l'affirmation à voix haute, tout le monde vote du pouce en même temps : en haut pour Info, en bas pour Intox.",
    color: "sky",
    shape: "arch",
    family: "savoir",
    durationMinutes: 3,
  },
  capabilities: {
    players: { min: 2, max: 20 },
    participation: ["solo"],
    supports: { shared: true, local: false, remote: false },
    offline: true,
    needs: { gestures: true, typing: "none" },
  },
};
