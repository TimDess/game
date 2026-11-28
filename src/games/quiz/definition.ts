import type { GameDefinition } from "../types";

export const quizDefinition: GameDefinition = {
  id: "quiz",
  mechanic: "answer",
  meta: {
    name: "Quiz",
    tagline: "Une question, quatre réponses.",
    oneLineRule: "Chacun son tour : choisis la bonne réponse avant la fin du chrono.",
    color: "violet",
    shape: "round",
    family: "savoir",
    durationMinutes: 5,
  },
  capabilities: {
    players: { min: 2, max: 20 },
    participation: ["solo"],
    // Phase 1 : seul le téléphone partagé est disponible. Le multijoueur arrive en Phase 5.
    supports: { shared: true, local: false, remote: false },
    offline: true,
    needs: { typing: "none" },
  },
};
