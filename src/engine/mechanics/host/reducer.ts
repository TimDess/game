import type { ActionContext, Player, PlayerId, ReduceResult } from "../../core/types";

/**
 * Mécanique « animateur » (un seul téléphone) : un contenu à la fois, la table répond à voix haute,
 * puis l'animateur révèle et coche qui a trouvé (100 points chacun). Sert au blind test « DJ »
 * (l'animateur est le DJ et ne marque pas) et à « Reconnais le son ».
 */
export const HOST_POINTS = 100;

export type HostPhase = "prompt" | "reveal" | "finished";

export interface HostState<I extends { id: string }> {
  version: number;
  phase: HostPhase;
  players: Player[];
  /** Joueur qui anime (ne peut pas marquer) ; null si l'animateur ne joue pas. */
  hostId: PlayerId | null;
  items: I[];
  index: number;
  found: (PlayerId[] | null)[];
  scores: Record<PlayerId, number>;
}

export type HostAction = { type: "reveal" } | { type: "validate"; correctPlayerIds: PlayerId[] };

export function createHostState<I extends { id: string }>(players: Player[], items: I[], hostId: PlayerId | null): HostState<I> {
  if (players.length === 0 || items.length === 0) throw new Error("Joueurs et contenus requis");
  const scores: Record<PlayerId, number> = {};
  players.forEach((p) => (scores[p.id] = 0));
  return { version: 0, phase: "prompt", players, hostId, items, index: 0, found: items.map(() => null), scores };
}

export function reduceHost<I extends { id: string }>(state: HostState<I>, action: HostAction, _ctx: ActionContext): ReduceResult<HostState<I>> {
  void _ctx;
  const bump = (s: HostState<I>): ReduceResult<HostState<I>> => ({ ok: true, state: { ...s, version: s.version + 1 } });
  switch (action.type) {
    case "reveal":
      if (state.phase !== "prompt") return { ok: false, error: "wrong_phase" };
      return bump({ ...state, phase: "reveal" });
    case "validate": {
      if (state.phase !== "reveal") return { ok: false, error: "wrong_phase" };
      const known = new Set(state.players.map((p) => p.id));
      const ids = Array.from(new Set(action.correctPlayerIds));
      if (ids.some((id) => !known.has(id))) return { ok: false, error: "unknown_player" };
      if (state.hostId && ids.includes(state.hostId)) return { ok: false, error: "host_cannot_score" };
      const scores = { ...state.scores };
      ids.forEach((id) => (scores[id] += HOST_POINTS));
      const found = state.found.slice();
      found[state.index] = ids;
      const next = state.index + 1;
      const done = next >= state.items.length;
      return bump({ ...state, scores, found, index: done ? state.index : next, phase: done ? "finished" : "prompt" });
    }
  }
}

/** L'animateur ne peut pas marquer : son maximum est nul pour la manche. */
export function hostMaxScores<I extends { id: string }>(state: HostState<I>): Record<PlayerId, number> {
  return Object.fromEntries(state.players.map((p) => [p.id, p.id === state.hostId ? 0 : state.items.length * HOST_POINTS]));
}
