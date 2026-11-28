import type { ActionContext, Player, PlayerId, ReduceResult } from "../../core/types";

/**
 * Mécanique « poll » (jeu La majorité), variante « à la table » :
 * le téléphone reste au centre, chacun montre son choix avec les doigts au signal,
 * puis l'animateur note le choix de chacun. Ceux qui ont choisi comme la majorité marquent.
 * Majorité = l'option la plus choisie, seule en tête, avec au moins 2 voix.
 * En cas d'égalité en tête, personne ne marque.
 */

export const POLL_POINTS = 100;

export interface PollQuestion {
  id: string;
  prompt: string;
  options: string[];
}

export type PollPhase = "question" | "reveal" | "finished";

export interface PollState {
  version: number;
  phase: PollPhase;
  players: Player[];
  questions: PollQuestion[];
  index: number;
  /** Choix de chaque joueur, par question (null tant que non saisi). */
  votes: (Record<PlayerId, number> | null)[];
  scores: Record<PlayerId, number>;
}

export type PollAction = { type: "record"; votes: Record<PlayerId, number> } | { type: "next" };

export interface PollOutcome {
  counts: number[];
  /** Indice de l'option majoritaire, ou null (égalité en tête, ou personne à 2 voix). */
  majority: number | null;
}

export function pollOutcome(votes: Record<PlayerId, number>, optionCount: number): PollOutcome {
  const counts = Array.from({ length: optionCount }, () => 0);
  Object.values(votes).forEach((v) => (counts[v] += 1));
  const top = Math.max(...counts);
  const leaders = counts.filter((c) => c === top).length;
  return { counts, majority: top >= 2 && leaders === 1 ? counts.indexOf(top) : null };
}

export function createPollState(players: Player[], questions: PollQuestion[]): PollState {
  if (players.length === 0 || questions.length === 0) throw new Error("Joueurs et questions requis");
  const scores: Record<PlayerId, number> = {};
  players.forEach((p) => (scores[p.id] = 0));
  return { version: 0, phase: "question", players, questions, index: 0, votes: questions.map(() => null), scores };
}

export function reducePoll(state: PollState, action: PollAction, _ctx: ActionContext): ReduceResult<PollState> {
  void _ctx;
  const bump = (s: PollState): ReduceResult<PollState> => ({ ok: true, state: { ...s, version: s.version + 1 } });
  switch (action.type) {
    case "record": {
      if (state.phase !== "question") return { ok: false, error: "wrong_phase" };
      const q = state.questions[state.index];
      const ids = state.players.map((p) => p.id);
      // Chaque joueur doit avoir un choix valide, et seulement les joueurs de la partie.
      if (Object.keys(action.votes).length !== ids.length) return { ok: false, error: "missing_votes" };
      const valid = ids.every((id) => {
        const v = action.votes[id];
        return Number.isInteger(v) && v >= 0 && v < q.options.length;
      });
      if (!valid) return { ok: false, error: "invalid_vote" };
      const votes = state.votes.slice();
      votes[state.index] = { ...action.votes };
      const { majority } = pollOutcome(action.votes, q.options.length);
      const scores = { ...state.scores };
      if (majority !== null) ids.forEach((id) => action.votes[id] === majority && (scores[id] += POLL_POINTS));
      return bump({ ...state, votes, scores, phase: "reveal" });
    }
    case "next": {
      if (state.phase !== "reveal") return { ok: false, error: "wrong_phase" };
      const next = state.index + 1;
      if (next >= state.questions.length) return bump({ ...state, phase: "finished" });
      return bump({ ...state, index: next, phase: "question" });
    }
  }
}

export function pollMaxScores(state: PollState): Record<PlayerId, number> {
  const max: Record<PlayerId, number> = {};
  state.players.forEach((p) => (max[p.id] = state.questions.length * POLL_POINTS));
  return max;
}
