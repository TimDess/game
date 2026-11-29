import type { DifficultyLevel } from "@/content/select";
import type { GenerationStrategy } from "@/engine/core/generations";
import type { ActionContext, GameId, Player, PlayerId, ReduceResult } from "@/engine/core/types";
import { reduceAnswer, type AnswerAction, type AnswerState } from "@/engine/mechanics/answer/reducer";
import { reduceTable, tableMaxScores, type TableAction, type TableState } from "@/engine/mechanics/answer/table";
import { deduceScores, reduceDeduce, type DeduceAction, type DeduceState } from "@/engine/mechanics/deduce/reducer";
import { estimateScores, reduceEstimate, type EstimateAction, type EstimateState } from "@/engine/mechanics/estimate/reducer";
import { performMaxScores, performScores, reducePerform, type PerformAction, type PerformState } from "@/engine/mechanics/perform/reducer";
import { orderMaxScores, reduceOrder, type OrderAction, type OrderState } from "@/engine/mechanics/order/reducer";
import { pollMaxScores, reducePoll, type PollAction, type PollState } from "@/engine/mechanics/poll/reducer";
import { reduceReveal, revealMaxScores, type RevealAction, type RevealState } from "@/engine/mechanics/reveal/reducer";
import { createChronologieRound } from "./chronologie/setup";
import { createBlindTestRound, type SongRoundItem } from "./blind-test/setup";
import { createReconnaisLeSonRound, type SoundRoundItem } from "./reconnais-le-son/setup";
import { hostMaxScores, reduceHost, type HostAction, type HostState } from "@/engine/mechanics/host/reducer";
import { createLaMajoriteRound } from "./la-majorite/setup";
import { createFaisLeDevinerRound, PERFORM_VARIANTS } from "./fais-le-deviner/setup";
import { createImposteurRound } from "./imposteur/setup";
import { createQuiSuisJeRound } from "./qui-suis-je/setup";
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
  | { gameId: "juste-chiffre"; state: EstimateState }
  | { gameId: "qui-suis-je"; state: RevealState }
  | { gameId: "fais-le-deviner"; state: PerformState }
  | { gameId: "imposteur"; state: DeduceState }
  | { gameId: "chronologie"; state: OrderState }
  | { gameId: "la-majorite"; state: PollState }
  | { gameId: "blind-test"; state: HostState<SongRoundItem> }
  | { gameId: "reconnais-le-son"; state: HostState<SoundRoundItem> };

export type RoundAction =
  | { gameId: "quiz"; action: AnswerAction }
  | { gameId: "info-intox"; action: TableAction }
  | { gameId: "juste-chiffre"; action: EstimateAction }
  | { gameId: "qui-suis-je"; action: RevealAction }
  | { gameId: "fais-le-deviner"; action: PerformAction }
  | { gameId: "imposteur"; action: DeduceAction }
  | { gameId: "chronologie"; action: OrderAction }
  | { gameId: "la-majorite"; action: PollAction }
  | { gameId: "blind-test"; action: HostAction }
  | { gameId: "reconnais-le-son"; action: HostAction };

export interface RoundContext {
  players: Player[];
  seed: number;
  difficulty: DifficultyLevel;
  timerSeconds: number | null;
  /** Taille de manche : « mix » (courte) ou « carte » (plus longue, un seul jeu). */
  size: "mix" | "carte";
  roundIndex: number;
  recentIds: ReadonlySet<string>;
  categories?: readonly string[];
  generation?: GenerationStrategy;
}

export function createRound(gameId: GameId, ctx: RoundContext): RoundState | null {
  const n = ctx.players.length;
  const startOffset = ctx.roundIndex % n;
  switch (gameId) {
    case "quiz": {
      const perPlayer = ctx.size === "carte" ? 2 : n <= 3 ? 2 : 1;
      const state = createQuizRound({ players: ctx.players, questionsPerPlayer: perPlayer, timerSeconds: ctx.timerSeconds, seed: ctx.seed, difficulty: ctx.difficulty, startOffset, recentIds: ctx.recentIds, categories: ctx.categories, generation: ctx.generation });
      if (state.turns.length === 0) return null;
      // Dans une partie, l'introduction de manche est gérée par la partie elle-même.
      const started = reduceAnswer(state, { type: "start" }, { now: 0 });
      return { gameId, state: started.ok ? started.state : state };
    }
    case "info-intox": {
      try {
        return { gameId, state: createInfoIntoxRound({ players: ctx.players, statements: ctx.size === "carte" ? 5 : 3, seed: ctx.seed, difficulty: ctx.difficulty, recentIds: ctx.recentIds, categories: ctx.categories, generation: ctx.generation }) };
      } catch {
        return null;
      }
    }
    case "juste-chiffre": {
      const state = createJusteChiffreRound({ players: ctx.players, seed: ctx.seed, difficulty: ctx.difficulty, startOffset, recentIds: ctx.recentIds, categories: ctx.categories, generation: ctx.generation });
      return state ? { gameId, state } : null;
    }
    case "qui-suis-je": {
      const cards = ctx.size === "carte" ? Math.max(4, n) : Math.min(3, n);
      const state = createQuiSuisJeRound({ players: ctx.players, cards, seed: ctx.seed, difficulty: ctx.difficulty, startOffset, recentIds: ctx.recentIds, categories: ctx.categories, generation: ctx.generation });
      return state ? { gameId, state } : null;
    }
    case "fais-le-deviner": {
      const variant = PERFORM_VARIANTS[ctx.roundIndex % PERFORM_VARIANTS.length];
      const turnSeconds = ctx.timerSeconds === null ? 60 : 45;
      const state = createFaisLeDevinerRound({ players: ctx.players, seed: ctx.seed, variant, turnSeconds, difficulty: ctx.difficulty, startOffset, recentIds: ctx.recentIds, categories: ctx.categories, generation: ctx.generation });
      return state ? { gameId, state } : null;
    }
    case "imposteur": {
      const state = createImposteurRound({ players: ctx.players, seed: ctx.seed, variant: ctx.roundIndex % 2 === 0 ? "blank" : "close", difficulty: ctx.difficulty, startOffset, recentIds: ctx.recentIds, categories: ctx.categories, generation: ctx.generation });
      return state ? { gameId, state } : null;
    }
    case "chronologie": {
      const setsPerPlayer = ctx.size === "carte" ? 2 : 1;
      const state = createChronologieRound({ players: ctx.players, setsPerPlayer, seed: ctx.seed, difficulty: ctx.difficulty, startOffset, recentIds: ctx.recentIds, categories: ctx.categories, generation: ctx.generation });
      return state ? { gameId, state } : null;
    }
    case "la-majorite": {
      const state = createLaMajoriteRound({ players: ctx.players, questions: ctx.size === "carte" ? 5 : 3, seed: ctx.seed, difficulty: ctx.difficulty, recentIds: ctx.recentIds, categories: ctx.categories, generation: ctx.generation });
      return state ? { gameId, state } : null;
    }
    case "blind-test": {
      // Le DJ change à chaque manche de blind test ; il ne marque pas.
      const state = createBlindTestRound({ players: ctx.players, count: ctx.size === "carte" ? 8 : 5, seed: ctx.seed, difficulty: ctx.difficulty, djIndex: ctx.roundIndex, recentIds: ctx.recentIds, generation: ctx.generation });
      return state ? { gameId, state } : null;
    }
    case "reconnais-le-son": {
      const state = createReconnaisLeSonRound({ players: ctx.players, count: ctx.size === "carte" ? 8 : 4, seed: ctx.seed, difficulty: ctx.difficulty, recentIds: ctx.recentIds, categories: ctx.categories, generation: ctx.generation });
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
    case "qui-suis-je": {
      const r = reduceReveal(round.state, action.action as RevealAction, ctx);
      return r.ok ? { ok: true, state: { gameId: "qui-suis-je", state: r.state } } : r;
    }
    case "fais-le-deviner": {
      const r = reducePerform(round.state, action.action as PerformAction, ctx);
      return r.ok ? { ok: true, state: { gameId: "fais-le-deviner", state: r.state } } : r;
    }
    case "imposteur": {
      const r = reduceDeduce(round.state, action.action as DeduceAction, ctx);
      return r.ok ? { ok: true, state: { gameId: "imposteur", state: r.state } } : r;
    }
    case "chronologie": {
      const r = reduceOrder(round.state, action.action as OrderAction, ctx);
      return r.ok ? { ok: true, state: { gameId: "chronologie", state: r.state } } : r;
    }
    case "la-majorite": {
      const r = reducePoll(round.state, action.action as PollAction, ctx);
      return r.ok ? { ok: true, state: { gameId: "la-majorite", state: r.state } } : r;
    }
    case "blind-test": {
      const r = reduceHost(round.state, action.action as HostAction, ctx);
      return r.ok ? { ok: true, state: { gameId: "blind-test", state: r.state } } : r;
    }
    case "reconnais-le-son": {
      const r = reduceHost(round.state, action.action as HostAction, ctx);
      return r.ok ? { ok: true, state: { gameId: "reconnais-le-son", state: r.state } } : r;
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
    case "qui-suis-je":
      return { ...round.state.scores };
    case "fais-le-deviner":
      return performScores(round.state);
    case "imposteur":
      return deduceScores(round.state);
    case "chronologie":
    case "la-majorite":
    case "blind-test":
    case "reconnais-le-son":
      return { ...round.state.scores };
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
    case "imposteur":
      round.state.players.forEach((p) => (max[p.id] = 100));
      return max;
    case "qui-suis-je":
      return revealMaxScores(round.state);
    case "fais-le-deviner":
      return performMaxScores(round.state);
    case "chronologie":
      return orderMaxScores(round.state);
    case "la-majorite":
      return pollMaxScores(round.state);
    case "blind-test":
      return hostMaxScores(round.state);
    case "reconnais-le-son":
      return hostMaxScores(round.state);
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
    case "qui-suis-je":
      return round.state.cards.map((c) => c.id);
    case "fais-le-deviner":
      return round.state.deck.slice(0, round.state.deckIndex + round.state.players.length * 3).map((c) => c.id);
    case "imposteur":
      return [round.state.contentId];
    case "chronologie":
      return round.state.turns.map((t) => t.set.id);
    case "la-majorite":
      return round.state.questions.map((q) => q.id);
    case "blind-test":
    case "reconnais-le-son":
      return round.state.items.map((i) => i.id);
  }
}
