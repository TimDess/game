import type { ActionContext, Player, PlayerId, ReduceResult } from "../../core/types";

/**
 * Mécanique « estimate » (jeu Juste chiffre), version un seul téléphone :
 * chacun saisit son estimation en secret, à son tour, puis on révèle tout ensemble.
 * Le plus proche marque 100 points, le deuxième 50 (les ex æquo partagent le rang).
 */

export const POINTS_BY_RANK: Record<number, number> = { 1: 100, 2: 50 };

export interface EstimateQuestion {
  id: string;
  prompt: string;
  answer: number;
  unit: string;
  min: number;
  max: number;
  decimals: number;
  explanation?: string;
  referenceDate?: string;
  sourceUrl?: string;
  sourceLabel?: string;
}

export type EstimatePhase = "handoff" | "input" | "reveal" | "finished";

export interface EstimateState {
  version: number;
  phase: EstimatePhase;
  players: Player[];
  question: EstimateQuestion;
  /** Ordre de passage (tourne d'une manche à l'autre pour l'équité). */
  order: PlayerId[];
  turn: number;
  guesses: Record<PlayerId, number>;
}

export type EstimateAction = { type: "begin_turn" } | { type: "submit"; value: number } | { type: "finish" };

export interface EstimateResult {
  playerId: PlayerId;
  guess: number;
  distance: number;
  rank: number;
  points: number;
}

export function createEstimateState(players: Player[], question: EstimateQuestion, startOffset = 0): EstimateState {
  if (players.length === 0) throw new Error("Au moins un joueur est requis");
  const n = players.length;
  const order = players.map((_, i) => players[(i + startOffset) % n].id);
  return { version: 0, phase: "handoff", players, question, order, turn: 0, guesses: {} };
}

export function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f) / f;
}

export function reduceEstimate(state: EstimateState, action: EstimateAction, _ctx: ActionContext): ReduceResult<EstimateState> {
  void _ctx;
  const bump = (s: EstimateState): ReduceResult<EstimateState> => ({ ok: true, state: { ...s, version: s.version + 1 } });
  switch (action.type) {
    case "begin_turn":
      if (state.phase !== "handoff") return { ok: false, error: "wrong_phase" };
      return bump({ ...state, phase: "input" });
    case "submit": {
      if (state.phase !== "input") return { ok: false, error: "wrong_phase" };
      const { min, max, decimals } = state.question;
      if (!Number.isFinite(action.value) || action.value < min || action.value > max) return { ok: false, error: "out_of_range" };
      const playerId = state.order[state.turn];
      const guesses = { ...state.guesses, [playerId]: roundTo(action.value, decimals) };
      const nextTurn = state.turn + 1;
      const allDone = nextTurn >= state.order.length;
      return bump({ ...state, guesses, turn: allDone ? state.turn : nextTurn, phase: allDone ? "reveal" : "handoff" });
    }
    case "finish":
      if (state.phase !== "reveal") return { ok: false, error: "wrong_phase" };
      return bump({ ...state, phase: "finished" });
  }
}

/** Classement par proximité. Calcul pur, utilisé pour l'affichage et le score. */
export function estimateResults(state: EstimateState): EstimateResult[] {
  const entries = state.order
    .filter((id) => state.guesses[id] !== undefined)
    .map((id) => ({ playerId: id, guess: state.guesses[id], distance: Math.abs(state.guesses[id] - state.question.answer) }))
    .sort((a, b) => a.distance - b.distance);
  return entries.map((e) => {
    const rank = entries.findIndex((x) => x.distance === e.distance) + 1;
    return { ...e, rank, points: POINTS_BY_RANK[rank] ?? 0 };
  });
}

export function estimateScores(state: EstimateState): Record<PlayerId, number> {
  const scores: Record<PlayerId, number> = {};
  state.players.forEach((p) => (scores[p.id] = 0));
  if (state.phase === "reveal" || state.phase === "finished") {
    estimateResults(state).forEach((r) => (scores[r.playerId] = r.points));
  }
  return scores;
}
