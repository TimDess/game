import type { DifficultyLevel } from "@/content/select";
import { createRng } from "@/engine/core/rng";
import type { ActionContext, GameId, Player, PlayerId, ReduceResult } from "@/engine/core/types";
import { compatibleGames, FORMAT_ROUNDS, pickNextGame, type MixCandidate, type PartyFormat } from "@/engine/mix/compose";
import { GAME_LIST } from "./registry";
import { createRound, isRoundFinished, reduceRound, roundContentIds, roundMaxScores, roundRawScores, type RoundAction, type RoundState } from "./rounds";

/**
 * Une partie = une suite de manches. En mode Mix, chaque manche est un jeu différent,
 * choisie au moment de l'entracte (Mix « roulant ») : les réglages peuvent changer
 * entre deux manches sans toucher à la manche en cours.
 */

export interface PartySettings {
  mode: "mix" | GameId;
  format: PartyFormat;
  difficulty: DifficultyLevel;
  timerSeconds: number | null;
}

export interface RoundRecord {
  gameId: GameId;
  raw: Record<PlayerId, number>;
  max: Record<PlayerId, number>;
  /** Score normalisé 0-100 par joueur : chaque manche pèse le même poids. */
  normalized: Record<PlayerId, number>;
}

export type PartyPhase = "round_intro" | "playing" | "intermission" | "finished";

export interface PartyState {
  version: number;
  phase: PartyPhase;
  players: Player[];
  settings: PartySettings;
  seed: number;
  roundIndex: number;
  totalRounds: number | null;
  round: RoundState | null;
  history: RoundRecord[];
  totals: Record<PlayerId, number>;
  usedIds: string[];
}

export type PartyAction =
  | { type: "begin_round" }
  | { type: "round"; action: RoundAction }
  | { type: "next_round" }
  | { type: "update_settings"; settings: Partial<Pick<PartySettings, "difficulty" | "timerSeconds">> }
  | { type: "end_party" };

const CANDIDATES: MixCandidate[] = GAME_LIST.map((g) => ({
  id: g.id,
  family: g.meta.family,
  players: g.capabilities.players,
  supports: g.capabilities.supports,
}));

/** Score normalisé : part des points obtenus sur le maximum possible pour ce joueur. */
export function normalize(raw: Record<PlayerId, number>, max: Record<PlayerId, number>): Record<PlayerId, number> {
  const out: Record<PlayerId, number> = {};
  Object.keys(max).forEach((id) => (out[id] = max[id] > 0 ? Math.round(((raw[id] ?? 0) / max[id]) * 100) : 0));
  return out;
}

function planRound(state: Pick<PartyState, "players" | "settings" | "seed" | "history" | "usedIds">, roundIndex: number, extraRecent: ReadonlySet<string>): RoundState | null {
  const compatible = compatibleGames(CANDIDATES, state.players.length, "shared");
  const rng = createRng((state.seed ^ Math.imul(roundIndex + 1, 2654435761)) >>> 0);
  const recentIds = new Set([...extraRecent, ...state.usedIds]);
  const ctx = {
    players: state.players,
    seed: (state.seed + roundIndex * 7919) >>> 0,
    difficulty: state.settings.difficulty,
    timerSeconds: state.settings.timerSeconds,
    size: state.settings.mode === "mix" ? ("mix" as const) : ("carte" as const),
    roundIndex,
    recentIds,
  };
  if (state.settings.mode !== "mix") return createRound(state.settings.mode, ctx);
  // Mix : si un jeu n'a plus de contenu disponible, on essaie les autres.
  const tried = new Set<GameId>();
  const history = state.history.map((h) => h.gameId);
  while (tried.size < compatible.length) {
    const id = pickNextGame(compatible.filter((c) => !tried.has(c.id)), history, rng);
    if (!id) break;
    const round = createRound(id, ctx);
    if (round) return round;
    tried.add(id);
  }
  return null;
}

export function createParty(input: { players: Player[]; settings: PartySettings; seed: number; recentIds?: ReadonlySet<string> }): PartyState {
  const totals: Record<PlayerId, number> = {};
  input.players.forEach((p) => (totals[p.id] = 0));
  const base = { players: input.players, settings: input.settings, seed: input.seed, history: [] as RoundRecord[], usedIds: [] as string[] };
  const round = planRound(base, 0, input.recentIds ?? new Set());
  return {
    version: 0,
    phase: round ? "round_intro" : "finished",
    ...base,
    roundIndex: 0,
    totalRounds: FORMAT_ROUNDS[input.settings.format],
    round,
    totals,
    usedIds: round ? roundContentIds(round) : [],
  };
}

const ok = (state: PartyState): ReduceResult<PartyState> => ({ ok: true, state: { ...state, version: state.version + 1 } });
const fail = (error: string): ReduceResult<PartyState> => ({ ok: false, error });

export function reduceParty(state: PartyState, action: PartyAction, ctx: ActionContext, recentIds: ReadonlySet<string> = new Set()): ReduceResult<PartyState> {
  switch (action.type) {
    case "begin_round":
      if (state.phase !== "round_intro" || !state.round) return fail("wrong_phase");
      return ok({ ...state, phase: "playing" });

    case "round": {
      if (state.phase !== "playing" || !state.round) return fail("wrong_phase");
      const r = reduceRound(state.round, action.action, ctx);
      if (!r.ok) return fail(r.error);
      if (!isRoundFinished(r.state)) return ok({ ...state, round: r.state });
      // Fin de manche : on enregistre les scores normalisés.
      const raw = roundRawScores(r.state);
      const max = roundMaxScores(r.state);
      const normalized = normalize(raw, max);
      const totals = { ...state.totals };
      Object.keys(totals).forEach((id) => (totals[id] += normalized[id] ?? 0));
      const history = [...state.history, { gameId: r.state.gameId, raw, max, normalized }];
      const lastRound = state.totalRounds !== null && history.length >= state.totalRounds;
      return ok({ ...state, round: r.state, history, totals, phase: lastRound ? "finished" : "intermission" });
    }

    case "update_settings":
      if (state.phase === "playing") return fail("round_in_progress");
      return ok({ ...state, settings: { ...state.settings, ...action.settings } });

    case "next_round": {
      if (state.phase !== "intermission") return fail("wrong_phase");
      const roundIndex = state.roundIndex + 1;
      const round = planRound(state, roundIndex, recentIds);
      if (!round) return ok({ ...state, phase: "finished" });
      return ok({ ...state, roundIndex, round, phase: "round_intro", usedIds: [...state.usedIds, ...roundContentIds(round)] });
    }

    case "end_party":
      if (state.phase === "finished") return fail("already_finished");
      return ok({ ...state, phase: "finished" });
  }
}
