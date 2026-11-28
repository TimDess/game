import type { ActionContext, Player, PlayerId, ReduceResult } from "../../core/types";

/**
 * Variante « à la table » de la mécanique answer (jeu Info ou intox).
 * Un seul téléphone, tenu par un animateur : la question est lue à voix haute,
 * tout le monde vote en même temps d'un geste (pouce en haut ou en bas),
 * puis l'animateur révèle la réponse et coche qui avait vu juste.
 */

export const TABLE_POINTS = 100;

export interface TableItem {
  id: string;
  statement: string;
  isTrue: boolean;
  explanation: string;
  sourceUrl?: string;
  sourceLabel?: string;
}

export type TablePhase = "statement" | "reveal" | "finished";

export interface TableState {
  version: number;
  phase: TablePhase;
  players: Player[];
  items: TableItem[];
  index: number;
  /** Joueurs ayant vu juste, par affirmation (null tant que non validé). */
  correct: (PlayerId[] | null)[];
  scores: Record<PlayerId, number>;
}

export type TableAction = { type: "reveal" } | { type: "validate"; correctPlayerIds: PlayerId[] };

export function createTableState(players: Player[], items: TableItem[]): TableState {
  if (players.length === 0 || items.length === 0) throw new Error("Joueurs et affirmations requis");
  const scores: Record<PlayerId, number> = {};
  players.forEach((p) => (scores[p.id] = 0));
  return { version: 0, phase: "statement", players, items, index: 0, correct: items.map(() => null), scores };
}

export function reduceTable(state: TableState, action: TableAction, _ctx: ActionContext): ReduceResult<TableState> {
  void _ctx;
  const bump = (s: TableState): ReduceResult<TableState> => ({ ok: true, state: { ...s, version: s.version + 1 } });
  switch (action.type) {
    case "reveal":
      if (state.phase !== "statement") return { ok: false, error: "wrong_phase" };
      return bump({ ...state, phase: "reveal" });
    case "validate": {
      if (state.phase !== "reveal") return { ok: false, error: "wrong_phase" };
      const known = new Set(state.players.map((p) => p.id));
      const unique = Array.from(new Set(action.correctPlayerIds));
      if (unique.some((id) => !known.has(id))) return { ok: false, error: "unknown_player" };
      const scores = { ...state.scores };
      unique.forEach((id) => (scores[id] += TABLE_POINTS));
      const correct = state.correct.slice();
      correct[state.index] = unique;
      const nextIndex = state.index + 1;
      const done = nextIndex >= state.items.length;
      return bump({ ...state, scores, correct, index: done ? state.index : nextIndex, phase: done ? "finished" : "statement" });
    }
  }
}

export function tableMaxScores(state: TableState): Record<PlayerId, number> {
  const max: Record<PlayerId, number> = {};
  state.players.forEach((p) => (max[p.id] = state.items.length * TABLE_POINTS));
  return max;
}
