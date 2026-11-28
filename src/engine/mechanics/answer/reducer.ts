import type { Rng } from "../../core/rng";
import type { ActionContext, Player, PlayerId, ReduceResult } from "../../core/types";

/**
 * Mécanique « answer » : une question, une seule bonne réponse.
 * Variante Phase 1 : chacun son tour sur un seul téléphone (« hot seat »).
 */

export const POINTS_CORRECT = 100;
/** Tolérance pour une réponse envoyée pile à la fin du chrono. */
export const LATE_GRACE_MS = 500;

export interface AnswerQuestion {
  id: string;
  prompt: string;
  /** Options dans l'ordre d'affichage (déjà mélangées). */
  options: string[];
  correctIndex: number;
  explanation?: string;
  category: string;
  sourceUrl?: string;
  sourceLabel?: string;
}

export interface AnswerTurn {
  playerId: PlayerId;
  question: AnswerQuestion;
}

export interface TurnResult {
  choice: number | null;
  correct: boolean;
  points: number;
  /** Temps de réponse en ms (null si sans chrono ou pas de réponse). */
  elapsedMs: number | null;
  timedOut: boolean;
}

export type AnswerPhase = "intro" | "handoff" | "question" | "reveal" | "finished";

export interface AnswerSettings {
  /** Durée du chrono en secondes ; null = pas de chrono. */
  timerSeconds: number | null;
}

export interface AnswerState {
  version: number;
  phase: AnswerPhase;
  players: Player[];
  turns: AnswerTurn[];
  turnIndex: number;
  settings: AnswerSettings;
  startedAt: number | null;
  deadline: number | null;
  /** Temps restant figé pendant une pause (ms), null si pas en pause. */
  pausedRemainingMs: number | null;
  results: (TurnResult | null)[];
  scores: Record<PlayerId, number>;
}

export type AnswerAction =
  | { type: "start" }
  | { type: "begin_turn" }
  | { type: "answer"; choice: number }
  | { type: "timeout" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "next" };

export interface SourceQuestion {
  id: string;
  prompt: string;
  options: string[];
  answerIndex: number;
  kind: "single" | "truefalse";
  explanation?: string;
  category: string;
  sources?: { label: string; url: string }[];
}

const NUMERIC = /^-?\d+([.,]\d+)?$/;

/**
 * Prépare une question. Les options sont mélangées, sauf :
 * - vrai/faux, toujours dans cet ordre ;
 * - réponses chiffrées, triées par ordre croissant (plus lisible que 12, 9, 10, 11).
 */
export function prepareQuestion(q: SourceQuestion, rng: Rng): AnswerQuestion {
  const indexes = q.options.map((_, i) => i);
  const numeric = q.options.every((o) => NUMERIC.test(o.trim()));
  const toNumber = (i: number) => Number(q.options[i].trim().replace(",", "."));
  const order =
    q.kind === "truefalse" ? indexes : numeric ? indexes.slice().sort((a, b) => toNumber(a) - toNumber(b)) : rng.shuffle(indexes);
  return {
    id: q.id,
    prompt: q.prompt,
    options: order.map((i) => q.options[i]),
    correctIndex: order.indexOf(q.answerIndex),
    explanation: q.explanation,
    category: q.category,
    sourceUrl: q.sources?.[0]?.url,
    sourceLabel: q.sources?.[0]?.label,
  };
}

export function createAnswerState(input: {
  players: Player[];
  turns: AnswerTurn[];
  settings: AnswerSettings;
}): AnswerState {
  if (input.players.length === 0) throw new Error("Au moins un joueur est requis");
  if (input.turns.length === 0) throw new Error("Au moins une question est requise");
  const scores: Record<PlayerId, number> = {};
  input.players.forEach((p) => (scores[p.id] = 0));
  return {
    version: 0,
    phase: "intro",
    players: input.players,
    turns: input.turns,
    turnIndex: 0,
    settings: input.settings,
    startedAt: null,
    deadline: null,
    pausedRemainingMs: null,
    results: input.turns.map(() => null),
    scores,
  };
}

const fail = (error: string): ReduceResult<AnswerState> => ({ ok: false, error });
const ok = (state: AnswerState): ReduceResult<AnswerState> => ({
  ok: true,
  state: { ...state, version: state.version + 1 },
});

function settle(state: AnswerState, choice: number | null, now: number, timedOut: boolean): AnswerState {
  const turn = state.turns[state.turnIndex];
  const correct = choice !== null && choice === turn.question.correctIndex;
  const points = correct ? POINTS_CORRECT : 0;
  const elapsedMs = state.settings.timerSeconds !== null && state.startedAt !== null && choice !== null ? now - state.startedAt : null;
  const results = state.results.slice();
  results[state.turnIndex] = { choice, correct, points, elapsedMs, timedOut };
  return {
    ...state,
    phase: "reveal",
    deadline: null,
    pausedRemainingMs: null,
    results,
    scores: { ...state.scores, [turn.playerId]: (state.scores[turn.playerId] ?? 0) + points },
  };
}

export function reduceAnswer(state: AnswerState, action: AnswerAction, ctx: ActionContext): ReduceResult<AnswerState> {
  const { now } = ctx;
  switch (action.type) {
    case "start":
      if (state.phase !== "intro") return fail("wrong_phase");
      return ok({ ...state, phase: "handoff" });

    case "begin_turn": {
      if (state.phase !== "handoff") return fail("wrong_phase");
      const seconds = state.settings.timerSeconds;
      return ok({ ...state, phase: "question", startedAt: now, deadline: seconds === null ? null : now + seconds * 1000 });
    }

    case "answer": {
      if (state.phase !== "question") return fail("wrong_phase");
      if (state.pausedRemainingMs !== null) return fail("paused");
      const turn = state.turns[state.turnIndex];
      if (!Number.isInteger(action.choice) || action.choice < 0 || action.choice >= turn.question.options.length) {
        return fail("invalid_choice");
      }
      // Réponse trop tardive : on la traite comme une absence de réponse.
      if (state.deadline !== null && now > state.deadline + LATE_GRACE_MS) {
        return ok(settle(state, null, now, true));
      }
      return ok(settle(state, action.choice, now, false));
    }

    case "timeout":
      if (state.phase !== "question") return fail("wrong_phase");
      if (state.deadline === null) return fail("no_timer");
      if (now < state.deadline) return fail("too_early");
      return ok(settle(state, null, now, true));

    case "pause":
      if (state.phase !== "question" || state.deadline === null) return fail("cannot_pause");
      if (state.pausedRemainingMs !== null) return fail("already_paused");
      return ok({ ...state, pausedRemainingMs: Math.max(0, state.deadline - now), deadline: null });

    case "resume": {
      if (state.pausedRemainingMs === null) return fail("not_paused");
      const remaining = state.pausedRemainingMs;
      // On décale aussi le départ pour que le temps de réponse exclue la pause.
      const total = (state.settings.timerSeconds ?? 0) * 1000;
      return ok({ ...state, deadline: now + remaining, startedAt: now - (total - remaining), pausedRemainingMs: null });
    }

    case "next": {
      if (state.phase !== "reveal") return fail("wrong_phase");
      const nextIndex = state.turnIndex + 1;
      if (nextIndex >= state.turns.length) return ok({ ...state, phase: "finished", startedAt: null });
      return ok({ ...state, phase: "handoff", turnIndex: nextIndex, startedAt: null });
    }
  }
}

/** Temps restant affichable (ms), calculé à partir de l'échéance : jamais d'état « par seconde ». */
export function remainingMs(state: AnswerState, now: number): number | null {
  if (state.pausedRemainingMs !== null) return state.pausedRemainingMs;
  if (state.deadline === null) return null;
  return Math.max(0, state.deadline - now);
}
