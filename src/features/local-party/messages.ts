/** Ton éditorial : complice et bienveillant, jamais moqueur. */
const CORRECT = ["Quelqu'un a visiblement révisé.", "Bien vu !", "Rien à redire.", "Exactement ça."];
const WRONG = ["Presque. Enfin, presque.", "C'était une réponse audacieuse.", "On ne dira rien.", "La prochaine sera la bonne."];
const TIMEOUT = ["Le chrono a gagné cette fois.", "Trop tard, mais l'intention y était."];

/** Choix déterministe (pas de hasard à l'affichage : le rendu reste stable). */
export function verdictFor(kind: "correct" | "wrong" | "timeout", seed: number): string {
  const list = kind === "correct" ? CORRECT : kind === "wrong" ? WRONG : TIMEOUT;
  return list[Math.abs(seed) % list.length];
}
