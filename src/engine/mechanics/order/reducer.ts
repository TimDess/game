import type { Rng } from "../../core/rng";
import type { ActionContext, Player, PlayerId, ReduceResult } from "../../core/types";

/**
 * Mécanique « order » (jeu Chronologie), version un seul téléphone :
 * chacun son tour, un joueur remet une série d'événements dans l'ordre
 * en les touchant du plus ancien au plus récent (pas de glisser-déposer obligatoire).
 * Score : une part égale des 100 points pour chaque événement à la bonne place.
 */

export interface OrderEvent {
  label: string;
  year: number;
}

export interface OrderSet {
  id: string;
  prompt: string;
  /** Événements dans l'ordre chronologique (la bonne réponse). */
  events: OrderEvent[];
  /** Ordre d'affichage : indices de `events`, mélangés. */
  presented: number[];
  explanation?: string;
  sourceUrl?: string;
  sourceLabel?: string;
}

export interface OrderTurn {
  playerId: PlayerId;
  set: OrderSet;
}

export type OrderPhase = "handoff" | "ordering" | "reveal" | "finished";

export interface OrderState {
  version: number;
  phase: OrderPhase;
  players: Player[];
  turns: OrderTurn[];
  turnIndex: number;
  /** Ordre proposé par le joueur (indices de `events`), null tant que non validé. */
  answers: (number[] | null)[];
  scores: Record<PlayerId, number>;
}

export type OrderAction = { type: "begin_turn" } | { type: "submit"; order: number[] } | { type: "next" };

/** Mélange l'ordre d'affichage en évitant de présenter la série déjà rangée. */
export function presentOrder(count: number, rng: Rng): number[] {
  const base = Array.from({ length: count }, (_, i) => i);
  for (let attempt = 0; attempt < 5; attempt++) {
    const shuffled = rng.shuffle(base);
    if (shuffled.some((v, i) => v !== i)) return shuffled;
  }
  return base.slice().reverse();
}

export function createOrderState(players: Player[], turns: OrderTurn[]): OrderState {
  if (players.length === 0 || turns.length === 0) throw new Error("Joueurs et séries requis");
  const scores: Record<PlayerId, number> = {};
  players.forEach((p) => (scores[p.id] = 0));
  return { version: 0, phase: "handoff", players, turns, turnIndex: 0, answers: turns.map(() => null), scores };
}

/** Nombre d'événements placés au bon rang. */
export function correctPositions(order: readonly number[]): number {
  return order.filter((v, i) => v === i).length;
}

export function orderPoints(order: readonly number[]): number {
  return order.length === 0 ? 0 : Math.round((correctPositions(order) / order.length) * 100);
}

function isPermutation(order: readonly number[], count: number): boolean {
  return order.length === count && new Set(order).size === count && order.every((v) => Number.isInteger(v) && v >= 0 && v < count);
}

export function reduceOrder(state: OrderState, action: OrderAction, _ctx: ActionContext): ReduceResult<OrderState> {
  void _ctx;
  const bump = (s: OrderState): ReduceResult<OrderState> => ({ ok: true, state: { ...s, version: s.version + 1 } });
  switch (action.type) {
    case "begin_turn":
      if (state.phase !== "handoff") return { ok: false, error: "wrong_phase" };
      return bump({ ...state, phase: "ordering" });
    case "submit": {
      if (state.phase !== "ordering") return { ok: false, error: "wrong_phase" };
      const turn = state.turns[state.turnIndex];
      if (!isPermutation(action.order, turn.set.events.length)) return { ok: false, error: "invalid_order" };
      const answers = state.answers.slice();
      answers[state.turnIndex] = action.order.slice();
      const scores = { ...state.scores, [turn.playerId]: state.scores[turn.playerId] + orderPoints(action.order) };
      return bump({ ...state, answers, scores, phase: "reveal" });
    }
    case "next": {
      if (state.phase !== "reveal") return { ok: false, error: "wrong_phase" };
      const next = state.turnIndex + 1;
      if (next >= state.turns.length) return bump({ ...state, phase: "finished" });
      return bump({ ...state, turnIndex: next, phase: "handoff" });
    }
  }
}

export function orderMaxScores(state: OrderState): Record<PlayerId, number> {
  const max: Record<PlayerId, number> = {};
  state.players.forEach((p) => (max[p.id] = 0));
  state.turns.forEach((t) => (max[t.playerId] += 100));
  return max;
}
