import type { ActionContext, Player, PlayerId, ReduceResult } from "../../core/types";

/**
 * Mécanique « reveal » (jeu Qui suis-je ?), version un seul téléphone :
 * à chaque personnage, un lecteur différent tient le téléphone, voit la réponse en secret
 * et lit les indices un à un. Les autres crient leurs propositions. Le lecteur désigne
 * le premier qui a trouvé : plus il y a eu d'indices, moins ça rapporte.
 */

export interface RevealCard {
  id: string;
  answer: string;
  clues: string[];
  sourceUrl?: string;
  sourceLabel?: string;
}

export type RevealPhase = "handoff" | "reading" | "result" | "finished";

export interface RevealResult {
  winnerId: PlayerId | null;
  cluesShown: number;
  points: number;
}

export interface RevealState {
  version: number;
  phase: RevealPhase;
  players: Player[];
  cards: RevealCard[];
  /** Lecteur de chaque carte (il ne marque pas sur sa propre carte). */
  readers: PlayerId[];
  index: number;
  cluesShown: number;
  results: (RevealResult | null)[];
  scores: Record<PlayerId, number>;
}

export type RevealAction =
  | { type: "begin" }
  | { type: "next_clue" }
  | { type: "found"; playerId: PlayerId }
  | { type: "nobody" }
  | { type: "next" };

/** Points selon le nombre d'indices lus : 4 indices → 100, 75, 50, 25. */
export function revealPoints(cluesShown: number, totalClues: number): number {
  return Math.round((100 * (totalClues - cluesShown + 1)) / totalClues);
}

export function createRevealState(players: Player[], cards: RevealCard[], startOffset = 0): RevealState {
  if (players.length < 2 || cards.length === 0) throw new Error("Au moins 2 joueurs et une carte");
  const scores: Record<PlayerId, number> = {};
  players.forEach((p) => (scores[p.id] = 0));
  const readers = cards.map((_, i) => players[(i + startOffset) % players.length].id);
  return { version: 0, phase: "handoff", players, cards, readers, index: 0, cluesShown: 0, results: cards.map(() => null), scores };
}

export function reduceReveal(state: RevealState, action: RevealAction, _ctx: ActionContext): ReduceResult<RevealState> {
  void _ctx;
  const bump = (s: RevealState): ReduceResult<RevealState> => ({ ok: true, state: { ...s, version: s.version + 1 } });
  const card = state.cards[state.index];
  switch (action.type) {
    case "begin":
      if (state.phase !== "handoff") return { ok: false, error: "wrong_phase" };
      return bump({ ...state, phase: "reading", cluesShown: 1 });
    case "next_clue":
      if (state.phase !== "reading") return { ok: false, error: "wrong_phase" };
      if (state.cluesShown >= card.clues.length) return { ok: false, error: "no_more_clues" };
      return bump({ ...state, cluesShown: state.cluesShown + 1 });
    case "found": {
      if (state.phase !== "reading") return { ok: false, error: "wrong_phase" };
      if (action.playerId === state.readers[state.index]) return { ok: false, error: "reader_cannot_score" };
      if (!state.players.some((p) => p.id === action.playerId)) return { ok: false, error: "unknown_player" };
      const points = revealPoints(state.cluesShown, card.clues.length);
      const results = state.results.slice();
      results[state.index] = { winnerId: action.playerId, cluesShown: state.cluesShown, points };
      return bump({ ...state, phase: "result", results, scores: { ...state.scores, [action.playerId]: state.scores[action.playerId] + points } });
    }
    case "nobody": {
      if (state.phase !== "reading") return { ok: false, error: "wrong_phase" };
      const results = state.results.slice();
      results[state.index] = { winnerId: null, cluesShown: state.cluesShown, points: 0 };
      return bump({ ...state, phase: "result", results });
    }
    case "next": {
      if (state.phase !== "result") return { ok: false, error: "wrong_phase" };
      const nextIndex = state.index + 1;
      if (nextIndex >= state.cards.length) return bump({ ...state, phase: "finished" });
      return bump({ ...state, phase: "handoff", index: nextIndex, cluesShown: 0 });
    }
  }
}

/** Maximum possible par joueur : 100 par carte qu'il ne lit pas lui-même. */
export function revealMaxScores(state: RevealState): Record<PlayerId, number> {
  const max: Record<PlayerId, number> = {};
  state.players.forEach((p) => (max[p.id] = state.readers.filter((r) => r !== p.id).length * 100));
  return max;
}
