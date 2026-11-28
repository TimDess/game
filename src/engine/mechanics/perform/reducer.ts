import type { ActionContext, Player, PlayerId, ReduceResult } from "../../core/types";

/**
 * Mécanique « perform » (jeu Fais-le deviner), version un seul téléphone :
 * chaque joueur, à son tour, fait deviner un maximum de cartes avant la fin du chrono.
 * Trois variantes : description libre, mots interdits, mime.
 * La validation est humaine : le joueur actif touche « Trouvé » ou « Passer ».
 */

export type PerformVariant = "describe" | "taboo" | "mime";

export interface PerformCardView {
  id: string;
  word: string;
  category: string;
  forbidden: string[];
}

export type PerformPhase = "handoff" | "active" | "summary" | "finished";

export interface PerformTurn {
  playerId: PlayerId;
  found: string[];
  passed: string[];
}

export interface PerformState {
  version: number;
  phase: PerformPhase;
  players: Player[];
  variant: PerformVariant;
  turnSeconds: number;
  order: PlayerId[];
  turn: number;
  deck: PerformCardView[];
  deckIndex: number;
  deadline: number | null;
  pausedRemainingMs: number | null;
  turns: PerformTurn[];
}

export type PerformAction =
  | { type: "begin" }
  | { type: "found" }
  | { type: "pass" }
  | { type: "timeout" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "next" };

export const PERFORM_GRACE_MS = 500;

export function createPerformState(input: {
  players: Player[];
  deck: PerformCardView[];
  variant: PerformVariant;
  turnSeconds: number;
  startOffset?: number;
}): PerformState {
  if (input.players.length < 2) throw new Error("Au moins 2 joueurs");
  if (input.deck.length === 0) throw new Error("Pioche vide");
  const n = input.players.length;
  const order = input.players.map((_, i) => input.players[(i + (input.startOffset ?? 0)) % n].id);
  return {
    version: 0,
    phase: "handoff",
    players: input.players,
    variant: input.variant,
    turnSeconds: input.turnSeconds,
    order,
    turn: 0,
    deck: input.deck,
    deckIndex: 0,
    deadline: null,
    pausedRemainingMs: null,
    turns: order.map((playerId) => ({ playerId, found: [], passed: [] })),
  };
}

export function currentCard(state: PerformState): PerformCardView | null {
  return state.deck[state.deckIndex] ?? null;
}

export function reducePerform(state: PerformState, action: PerformAction, ctx: ActionContext): ReduceResult<PerformState> {
  const bump = (s: PerformState): ReduceResult<PerformState> => ({ ok: true, state: { ...s, version: s.version + 1 } });
  const fail = (error: string): ReduceResult<PerformState> => ({ ok: false, error });
  const endTurn = (s: PerformState): PerformState => ({ ...s, phase: "summary", deadline: null, pausedRemainingMs: null });

  switch (action.type) {
    case "begin":
      if (state.phase !== "handoff") return fail("wrong_phase");
      if (!currentCard(state)) return bump(endTurn(state));
      return bump({ ...state, phase: "active", deadline: ctx.now + state.turnSeconds * 1000 });

    case "found":
    case "pass": {
      if (state.phase !== "active") return fail("wrong_phase");
      if (state.pausedRemainingMs !== null) return fail("paused");
      const card = currentCard(state);
      if (!card) return bump(endTurn(state));
      // Un appui après la fin du chrono (au-delà de la tolérance) ne compte pas.
      if (state.deadline !== null && ctx.now > state.deadline + PERFORM_GRACE_MS) return bump(endTurn(state));
      const turns = state.turns.slice();
      const t = { ...turns[state.turn] };
      if (action.type === "found") t.found = [...t.found, card.id];
      else t.passed = [...t.passed, card.id];
      turns[state.turn] = t;
      const next = { ...state, turns, deckIndex: state.deckIndex + 1 };
      return bump(currentCard(next) ? next : endTurn(next));
    }

    case "timeout":
      if (state.phase !== "active" || state.deadline === null) return fail("wrong_phase");
      if (ctx.now < state.deadline) return fail("too_early");
      return bump(endTurn(state));

    case "pause":
      if (state.phase !== "active" || state.deadline === null) return fail("cannot_pause");
      return bump({ ...state, pausedRemainingMs: Math.max(0, state.deadline - ctx.now), deadline: null });

    case "resume":
      if (state.pausedRemainingMs === null) return fail("not_paused");
      return bump({ ...state, deadline: ctx.now + state.pausedRemainingMs, pausedRemainingMs: null });

    case "next": {
      if (state.phase !== "summary") return fail("wrong_phase");
      const nextTurn = state.turn + 1;
      if (nextTurn >= state.order.length) return bump({ ...state, phase: "finished" });
      return bump({ ...state, phase: "handoff", turn: nextTurn });
    }
  }
}

export function performRemainingMs(state: PerformState, now: number): number | null {
  if (state.pausedRemainingMs !== null) return state.pausedRemainingMs;
  if (state.deadline === null) return null;
  return Math.max(0, state.deadline - now);
}

/** Score brut : une carte trouvée = 1 point pour celui qui fait deviner. */
export function performScores(state: PerformState): Record<PlayerId, number> {
  const scores: Record<PlayerId, number> = {};
  state.players.forEach((p) => (scores[p.id] = 0));
  state.turns.forEach((t) => (scores[t.playerId] += t.found.length));
  return scores;
}

/**
 * Normalisation : le meilleur de la manche obtient 100, les autres au prorata.
 * Le nombre de cartes possibles dépend du rythme du groupe, pas d'un maximum théorique.
 */
export function performMaxScores(state: PerformState): Record<PlayerId, number> {
  const best = Math.max(0, ...Object.values(performScores(state)));
  const max: Record<PlayerId, number> = {};
  state.players.forEach((p) => (max[p.id] = best));
  return max;
}
