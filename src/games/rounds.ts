import type { DifficultyLevel } from "@/content/select";
import type { ActionContext, GameId, Player, PlayerId, ReduceResult } from "@/engine/core/types";
import { reduceAnswer, type AnswerAction, type AnswerState } from "@/engine/mechanics/answer/reducer";
import { reduceTable, tableMaxScores, type TableAction, type TableState } from "@/engine/mechanics/answer/table";
import { estimateScores, reduceEstimate, type EstimateAction, type EstimateState } from "@/engine/mechanics/estimate/reducer";
import { createInfoIntoxRound } from "./info-intox/setup";
import { createJusteChiffreRound } from "./juste-chiffre/setup";
import { createQuizRound } from "./quiz/setup";

/**
 * Adaptateur commun : chaque manche, quel que soit le jeu, sait se créer, recevoir
 * des actions, dire si elle est terminée, et donner ses scores bruts et maximum.
 */
export type RoundState =
  | { gameId: "quiz"; state: AnswerState }
  | { gameId: "info-intox"; state: TableState }
  | { gameId: "juste-chiffre"; state: EstimateState };

export type RoundAction =
  | { gameId: "quiz"; action: AnswerAction }
  | { gameId: "info-intox"; action: TableAction }
  | { gameId: "juste-chiffre"; action: EstimateAction };

export interface RoundContext {
  players: Player[];
  seed: number;
  difficulty: DifficultyLevel;
  timerSeconds: number | null;
  /** Taille de manche : « mix » (courte) ou « carte » (plus longue, un seul jeu). */
  size: "mix" | "carte";
  roundIndex: number;
  recentIds: ReadonlySet<string>;
}

export function createRound(gameId: GameId, ctx: RoundContext): RoundState | null {
  const n = ctx.players.length;
  const startOffset = ctx.roundIndex % n;
  switch (gameId) {
    case "quiz": {
      const perPlayer = ctx.size === "carte" ? 2 : n <= 3 ? 2 : 1;
      const state = createQuizRound({ players: ctx.players, questionsPerPlayer: perPlayer, timerSeconds: ctx.timerSeconds, seed: ctx.seed, difficulty: ctx.difficulty, startOffset, recentIds: ctx.recentIds });
      if (state.turns.length === 0) return null;
      // Dans une partie, l'introduction de manche est gérée par la partie elle-même.
      const started = reduceAnswer(state, { type: "start" }, { now: 0 });
      return { gameId, state: started.ok ? started.state : state };
    }
    case "info-intox": {
      try {
        return { gameId, state: createInfoIntoxRound({ players: ctx.players, statements: ctx.size === "carte" ? 5 : 3, seed: ctx.seed, difficulty: ctx.difficulty, recentIds: ctx.recentIds }) };
      } catch {
        return null;
      }
    }
    case "juste-chiffre": {
      const state = createJusteChiffreRound({ players: ctx.players, seed: ctx.seed, difficulty: ctx.difficulty, startOffset, recentIds: ctx.recentIds });
      return state ? { gameId, state } : null;
    }
  }
}

export function reduceRound(round: RoundState, action: RoundAction, ctx: ActionContext): ReduceResult<RoundState> {
  if (round.gameId !== action.gameId) return { ok: false, error: "wrong_game" };
  switch (round.gameId) {
    case "quiz": {
      const r = reduceAnswer(round.state, action.action as AnswerAction, ctx);
      return r.ok ? { ok: true, state: { gameId: "quiz", state: r.state } } : r;
    }
    case "info-intox": {
      const r = reduceTable(round.state, action.action as TableAction, ctx);
      return r.ok ? { ok: true, state: { gameId: "info-intox", state: r.state } } : r;
    }
    case "juste-chiffre": {
      const r = reduceEstimate(round.state, action.action as EstimateAction, ctx);
      return r.ok ? { ok: true, state: { gameId: "juste-chiffre", state: r.state } } : r;
    }
  }
}

export function isRoundFinished(round: RoundState): boolean {
  return round.state.phase === "finished";
}

export function roundRawScores(round: RoundState): Record<PlayerId, number> {
  switch (round.gameId) {
    case "quiz":
      return { ...round.state.scores };
    case "info-intox":
      return { ...round.state.scores };
    case "juste-chiffre":
      return estimateScores(round.state);
  }
}

export function roundMaxScores(round: RoundState): Record<PlayerId, number> {
  const max: Record<PlayerId, number> = {};
  switch (round.gameId) {
    case "quiz":
      round.state.players.forEach((p) => (max[p.id] = 0));
      round.state.turns.forEach((t) => (max[t.playerId] += 100));
      return max;
    case "info-intox":
      return tableMaxScores(round.state);
    case "juste-chiffre":
      round.state.players.forEach((p) => (max[p.id] = 100));
      return max;
  }
}

export function roundContentIds(round: RoundState): string[] {
  switch (round.gameId) {
    case "quiz":
      return round.state.turns.map((t) => t.question.id);
    case "info-intox":
      return round.state.items.map((i) => i.id);
    case "juste-chiffre":
      return [round.state.question.id];
  }
}
