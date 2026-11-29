import type { ActionContext, Player, PlayerId, ReduceResult } from "../../core/types";
import { LATE_GRACE_MS, POINTS_CORRECT, type AnswerQuestion } from "./reducer";

/**
 * Mécanique « answer », variante simultanée (multijoueur) : tout le monde voit la même question
 * sur son propre téléphone et répond en même temps. Le serveur fait autorité : l'heure (`now`)
 * vient toujours de lui, et une réponse ne peut concerner que le joueur authentifié.
 *
 * Phases : question → reveal → (question …) → finished.
 * - la révélation arrive dès que tous les joueurs actifs ont répondu, ou à l'échéance ;
 * - une réponse reçue après l'échéance + 500 ms est refusée (« trop tard ») ;
 * - l'organisateur passe à la question suivante.
 */

export interface SimAnswer {
  choice: number;
  /** Temps de réponse en ms depuis l'ouverture de la question. */
  elapsedMs: number;
}

export type SimPhase = "question" | "reveal" | "finished";

export interface SimState {
  version: number;
  phase: SimPhase;
  players: Player[];
  /** Joueurs attendus (les absents ne bloquent pas la révélation). */
  activeIds: PlayerId[];
  questions: AnswerQuestion[];
  index: number;
  timerSeconds: number | null;
  openedAt: number;
  deadline: number | null;
  answers: Record<PlayerId, SimAnswer>[];
  scores: Record<PlayerId, number>;
}

export type SimAction =
  | { type: "answer"; playerId: PlayerId; choice: number }
  /** Clôture à l'échéance (envoyée par n'importe quel joueur, vérifiée avec l'heure du serveur). */
  | { type: "close" }
  /** L'organisateur clôt la question sans attendre (joueur parti, par exemple). */
  | { type: "force_close" }
  | { type: "next" }
  | { type: "set_active"; activeIds: PlayerId[] };

export function createSimState(players: Player[], questions: AnswerQuestion[], timerSeconds: number | null, now: number): SimState {
  if (players.length === 0 || questions.length === 0) throw new Error("Joueurs et questions requis");
  const scores: Record<PlayerId, number> = {};
  players.forEach((p) => (scores[p.id] = 0));
  return {
    version: 0,
    phase: "question",
    players,
    activeIds: players.map((p) => p.id),
    questions,
    index: 0,
    timerSeconds,
    openedAt: now,
    deadline: timerSeconds === null ? null : now + timerSeconds * 1000,
    answers: questions.map(() => ({})),
    scores,
  };
}

function reveal(state: SimState): SimState {
  const q = state.questions[state.index];
  const scores = { ...state.scores };
  for (const [id, a] of Object.entries(state.answers[state.index])) if (a.choice === q.correctIndex) scores[id] = (scores[id] ?? 0) + POINTS_CORRECT;
  return { ...state, phase: "reveal", scores };
}

const allAnswered = (s: SimState) => s.activeIds.length > 0 && s.activeIds.every((id) => s.answers[s.index][id] !== undefined);

export function reduceSim(state: SimState, action: SimAction, ctx: ActionContext): ReduceResult<SimState> {
  const bump = (s: SimState): ReduceResult<SimState> => ({ ok: true, state: { ...s, version: s.version + 1 } });
  switch (action.type) {
    case "answer": {
      if (state.phase !== "question") return { ok: false, error: "wrong_phase" };
      if (!state.players.some((p) => p.id === action.playerId)) return { ok: false, error: "unknown_player" };
      const q = state.questions[state.index];
      if (!Number.isInteger(action.choice) || action.choice < 0 || action.choice >= q.options.length) return { ok: false, error: "invalid_choice" };
      if (state.answers[state.index][action.playerId]) return { ok: false, error: "already_answered" };
      if (state.deadline !== null && ctx.now > state.deadline + LATE_GRACE_MS) return { ok: false, error: "too_late" };
      const answers = state.answers.slice();
      answers[state.index] = { ...answers[state.index], [action.playerId]: { choice: action.choice, elapsedMs: Math.max(0, ctx.now - state.openedAt) } };
      const next = { ...state, answers };
      return bump(allAnswered(next) ? reveal(next) : next);
    }
    case "close":
      if (state.phase !== "question") return { ok: false, error: "wrong_phase" };
      if (state.deadline === null || ctx.now < state.deadline) return { ok: false, error: "not_yet" };
      return bump(reveal(state));
    case "force_close":
      if (state.phase !== "question") return { ok: false, error: "wrong_phase" };
      return bump(reveal(state));
    case "next": {
      if (state.phase !== "reveal") return { ok: false, error: "wrong_phase" };
      const index = state.index + 1;
      if (index >= state.questions.length) return bump({ ...state, phase: "finished" });
      return bump({
        ...state,
        phase: "question",
        index,
        openedAt: ctx.now,
        deadline: state.timerSeconds === null ? null : ctx.now + state.timerSeconds * 1000,
      });
    }
    case "set_active": {
      const known = new Set(state.players.map((p) => p.id));
      const activeIds = action.activeIds.filter((id) => known.has(id));
      const next = { ...state, activeIds };
      // Le dernier joueur attendu vient de partir : inutile de patienter.
      return bump(next.phase === "question" && allAnswered(next) ? reveal(next) : next);
    }
  }
}

/* ─── Projections : ce que chaque appareil a le droit de voir ─────────────── */

export interface SimPublicView {
  phase: SimPhase;
  index: number;
  total: number;
  question: { id: string; prompt: string; options: string[]; category: string };
  deadline: number | null;
  timerSeconds: number | null;
  answeredIds: PlayerId[];
  activeIds: PlayerId[];
  scores: Record<PlayerId, number>;
  /** Seulement après la révélation : bonne réponse, choix de chacun, explication. */
  reveal: null | {
    correctIndex: number;
    choices: Record<PlayerId, number>;
    explanation?: string;
    sourceUrl?: string;
    sourceLabel?: string;
  };
}

/** Vue commune : pendant la question, ni la bonne réponse ni les choix des autres. */
export function simPublicView(state: SimState): SimPublicView {
  const q = state.questions[state.index];
  const answers = state.answers[state.index];
  const revealed = state.phase !== "question";
  return {
    phase: state.phase,
    index: state.index,
    total: state.questions.length,
    question: { id: q.id, prompt: q.prompt, options: q.options, category: q.category },
    deadline: state.deadline,
    timerSeconds: state.timerSeconds,
    answeredIds: Object.keys(answers),
    activeIds: state.activeIds,
    scores: state.scores,
    reveal: revealed
      ? {
          correctIndex: q.correctIndex,
          choices: Object.fromEntries(Object.entries(answers).map(([id, a]) => [id, a.choice])),
          explanation: q.explanation,
          sourceUrl: q.sourceUrl,
          sourceLabel: q.sourceLabel,
        }
      : null,
  };
}

export interface SimPrivateView {
  /** Mon choix pour la question en cours (pour l'afficher après un rechargement). */
  myChoice: number | null;
}

export function simPrivateView(state: SimState, playerId: PlayerId): SimPrivateView {
  return { myChoice: state.answers[state.index]?.[playerId]?.choice ?? null };
}
