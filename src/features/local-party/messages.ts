import { t } from "@/i18n";
/** Ton éditorial : complice et bienveillant, jamais moqueur. */

/** Choix déterministe (pas de hasard à l'affichage : le rendu reste stable). */
export function verdictFor(kind: "correct" | "wrong" | "timeout", seed: number): string {
  const list = t.quiz.verdicts[kind];
  return list[Math.abs(seed) % list.length];
}
