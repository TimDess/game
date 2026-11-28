import type { AnswerState } from "../mechanics/answer/reducer";
import type { PlayerId } from "../core/types";

/**
 * Distinctions humoristiques. Règle : elles ne reposent que sur des faits observés
 * pendant la partie, jamais sur des comportements supposés.
 */
export interface Award {
  id: "flawless" | "lightning";
  title: string;
  playerId: PlayerId;
  detail: string;
}

export function computeQuizAwards(state: AnswerState): Award[] {
  const awards: Award[] = [];
  const perPlayer = new Map<PlayerId, { asked: number; correct: number }>();
  state.turns.forEach((turn, i) => {
    const r = state.results[i];
    if (!r) return;
    const s = perPlayer.get(turn.playerId) ?? { asked: 0, correct: 0 };
    s.asked += 1;
    if (r.correct) s.correct += 1;
    perPlayer.set(turn.playerId, s);
  });

  // Sans faute : toutes ses questions justes (au moins 2 posées).
  for (const [playerId, s] of perPlayer) {
    if (s.asked >= 2 && s.correct === s.asked) {
      awards.push({ id: "flawless", title: "Sans faute", playerId, detail: `${s.correct} sur ${s.asked}` });
    }
  }

  // Éclair : la bonne réponse la plus rapide (seulement si le chrono était activé).
  let fastest: { playerId: PlayerId; ms: number } | null = null;
  state.turns.forEach((turn, i) => {
    const r = state.results[i];
    if (r?.correct && r.elapsedMs !== null && (!fastest || r.elapsedMs < fastest.ms)) {
      fastest = { playerId: turn.playerId, ms: r.elapsedMs };
    }
  });
  if (fastest) {
    const f = fastest as { playerId: PlayerId; ms: number };
    awards.push({ id: "lightning", title: "L'éclair", playerId: f.playerId, detail: `Bonne réponse en ${(f.ms / 1000).toFixed(1).replace(".", ",")} s` });
  }
  return awards;
}
