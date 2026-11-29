import type { ActionContext, Player, PlayerId, ReduceResult } from "../core/types";

/**
 * Moteur « simultané » commun au multijoueur : un contenu s'affiche sur tous les téléphones,
 * chacun soumet sa réponse en secret, puis tout se dévoile. Chaque jeu apporte seulement ses règles
 * (validation d'une réponse, calcul des points). Le serveur fait autorité : l'heure vient de lui
 * et une réponse ne concerne que le joueur authentifié.
 *
 * Phases : question → reveal → (question …) → finished.
 */

/** Tolérance pour une réponse envoyée pile à la fin du chrono (latence réseau). */
export const SIM_LATE_GRACE_MS = 500;
export const SIM_POINTS_PER_ITEM = 100;

export interface SimultaneousRules<I, S> {
  /** Valide et nettoie une réponse brute venue du client ; null si elle est invalide. */
  parse(item: I, raw: unknown): S | null;
  /** Points de chaque joueur pour cet élément (0 à 100), à partir de toutes les réponses. */
  score(item: I, submissions: Record<PlayerId, S>): Record<PlayerId, number>;
}

export interface Submission<S> {
  value: S;
  elapsedMs: number;
}

export type SimultaneousPhase = "question" | "reveal" | "finished";

export interface SimultaneousState<I, S> {
  version: number;
  phase: SimultaneousPhase;
  players: Player[];
  /** Joueurs attendus (un joueur parti ne bloque pas la révélation). */
  activeIds: PlayerId[];
  items: I[];
  index: number;
  timerSeconds: number | null;
  openedAt: number;
  deadline: number | null;
  submissions: Record<PlayerId, Submission<S>>[];
  /** Points par élément, connus à la révélation. */
  points: (Record<PlayerId, number> | null)[];
  scores: Record<PlayerId, number>;
}

export type SimultaneousAction =
  | { type: "submit"; playerId: PlayerId; value: unknown }
  | { type: "close" }
  | { type: "force_close" }
  | { type: "next" }
  | { type: "set_active"; activeIds: PlayerId[] };

export function createSimultaneous<I, S>(players: Player[], items: I[], timerSeconds: number | null, now: number): SimultaneousState<I, S> {
  if (players.length === 0 || items.length === 0) throw new Error("Joueurs et contenus requis");
  const scores: Record<PlayerId, number> = {};
  players.forEach((p) => (scores[p.id] = 0));
  return {
    version: 0,
    phase: "question",
    players,
    activeIds: players.map((p) => p.id),
    items,
    index: 0,
    timerSeconds,
    openedAt: now,
    deadline: timerSeconds === null ? null : now + timerSeconds * 1000,
    submissions: items.map(() => ({})),
    points: items.map(() => null),
    scores,
  };
}

function reveal<I, S>(rules: SimultaneousRules<I, S>, state: SimultaneousState<I, S>): SimultaneousState<I, S> {
  const subs = state.submissions[state.index];
  const values = Object.fromEntries(Object.entries(subs).map(([id, s]) => [id, s.value])) as Record<PlayerId, S>;
  const raw = rules.score(state.items[state.index], values);
  const itemPoints: Record<PlayerId, number> = {};
  const scores = { ...state.scores };
  for (const p of state.players) {
    const pts = Math.max(0, Math.min(SIM_POINTS_PER_ITEM, Math.round(raw[p.id] ?? 0)));
    itemPoints[p.id] = pts;
    scores[p.id] = (scores[p.id] ?? 0) + pts;
  }
  const points = state.points.slice();
  points[state.index] = itemPoints;
  return { ...state, phase: "reveal", points, scores };
}

const allAnswered = <I, S>(s: SimultaneousState<I, S>) => s.activeIds.length > 0 && s.activeIds.every((id) => s.submissions[s.index][id] !== undefined);

export function reduceSimultaneous<I, S>(
  rules: SimultaneousRules<I, S>,
  state: SimultaneousState<I, S>,
  action: SimultaneousAction,
  ctx: ActionContext,
): ReduceResult<SimultaneousState<I, S>> {
  const bump = (s: SimultaneousState<I, S>): ReduceResult<SimultaneousState<I, S>> => ({ ok: true, state: { ...s, version: s.version + 1 } });
  switch (action.type) {
    case "submit": {
      if (state.phase !== "question") return { ok: false, error: "wrong_phase" };
      if (!state.players.some((p) => p.id === action.playerId)) return { ok: false, error: "unknown_player" };
      if (state.submissions[state.index][action.playerId]) return { ok: false, error: "already_answered" };
      if (state.deadline !== null && ctx.now > state.deadline + SIM_LATE_GRACE_MS) return { ok: false, error: "too_late" };
      const value = rules.parse(state.items[state.index], action.value);
      if (value === null) return { ok: false, error: "invalid_answer" };
      const submissions = state.submissions.slice();
      submissions[state.index] = { ...submissions[state.index], [action.playerId]: { value, elapsedMs: Math.max(0, ctx.now - state.openedAt) } };
      const next = { ...state, submissions };
      return bump(allAnswered(next) ? reveal(rules, next) : next);
    }
    case "close":
      if (state.phase !== "question") return { ok: false, error: "wrong_phase" };
      if (state.deadline === null || ctx.now < state.deadline) return { ok: false, error: "not_yet" };
      return bump(reveal(rules, state));
    case "force_close":
      if (state.phase !== "question") return { ok: false, error: "wrong_phase" };
      return bump(reveal(rules, state));
    case "next": {
      if (state.phase !== "reveal") return { ok: false, error: "wrong_phase" };
      const index = state.index + 1;
      if (index >= state.items.length) return bump({ ...state, phase: "finished" });
      return bump({ ...state, phase: "question", index, openedAt: ctx.now, deadline: state.timerSeconds === null ? null : ctx.now + state.timerSeconds * 1000 });
    }
    case "set_active": {
      const known = new Set(state.players.map((p) => p.id));
      const next = { ...state, activeIds: action.activeIds.filter((id) => known.has(id)) };
      return bump(next.phase === "question" && allAnswered(next) ? reveal(rules, next) : next);
    }
  }
}

/** Points maximum de la manche pour chaque joueur (100 par élément). */
export function simultaneousMax<I, S>(state: SimultaneousState<I, S>): Record<PlayerId, number> {
  return Object.fromEntries(state.players.map((p) => [p.id, state.items.length * SIM_POINTS_PER_ITEM]));
}
