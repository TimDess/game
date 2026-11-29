import { createRng } from "@/engine/core/rng";
import { isNameTaken, nextAvatar, sanitizeName } from "@/engine/core/players";
import { AGE_BANDS, AVATAR_COLORS, AVATAR_SHAPES, type ActionContext, type AgeBandId, type Avatar, type Player, type PlayerId, type ReduceResult } from "@/engine/core/types";
import { pickNextGame } from "@/engine/mix/compose";
import {
  createSimultaneous,
  reduceSimultaneous,
  simultaneousMax,
  type SimultaneousAction,
  type SimultaneousPhase,
  type SimultaneousState,
} from "@/engine/mechanics/simultaneous";
import type { DifficultyLevel } from "@/content/select";
import { getGame } from "@/games/registry";
import { buildTeams, collectiveScore, MIN_TEAM_PLAYERS, normalize, teamTotals, type Participation, type RoundRecord, type Team } from "@/games/party";
import { isMultiGameId, MULTI_GAME_IDS, MULTI_GAMES, type MultiGameId, type RoomLength } from "@/games/multi/rules";

/**
 * Salon multijoueur : lobby, organisateur, réglages, puis une partie d'une ou plusieurs manches
 * (un seul jeu, ou le Mix), avec entracte, en individuel, en équipes ou tous ensemble.
 * Reducer pur et déterministe, exécuté uniquement par le serveur (qui fait autorité).
 * L'acteur de chaque action est l'identité authentifiée, jamais une valeur envoyée par le client.
 */

export const ROOM_LIMITS = { minPlayers: 2, maxPlayers: 16, maxNameLength: 16 } as const;
export const ROOM_LENGTHS: RoomLength[] = ["quick", "standard", "evening"];
export const ROOM_TIMERS = [15, 20, 30] as const;
/** Nombre de manches d'un Mix selon la durée choisie. */
export const MIX_ROUNDS: Record<RoomLength, number> = { quick: 3, standard: 6, evening: 10 };

export type RoomMode = "mix" | MultiGameId;

export interface RoomSettings {
  mode: RoomMode;
  length: RoomLength;
  difficulty: DifficultyLevel;
  timerSeconds: (typeof ROOM_TIMERS)[number] | null;
  participation: Participation;
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = { mode: "mix", length: "quick", difficulty: 3, timerSeconds: 20, participation: "solo" };

export interface RoomPlayer extends Player {
  joinedAt: number;
  /** Parti en cours de partie : garde ses points, n'est plus attendu. */
  left: boolean;
}

export type RoomStatus = "lobby" | "playing" | "intermission" | "finished";

export interface RoomRound {
  gameId: MultiGameId;
  state: SimultaneousState<{ id: string }, unknown>;
}

export interface RoomState {
  code: string;
  status: RoomStatus;
  hostId: PlayerId;
  players: RoomPlayer[];
  settings: RoomSettings;
  seed: number;
  /** Nombre de parties lancées dans ce salon (graine différente à chaque revanche). */
  match: number;
  roundIndex: number;
  totalRounds: number;
  round: RoomRound | null;
  history: RoundRecord[];
  teams: Team[];
  /** Contenus déjà joués dans ce salon : jamais de répétition, même à la revanche. */
  usedIds: string[];
}

export interface JoinInfo {
  name: string;
  avatar?: Avatar;
  ageBand?: AgeBandId;
}

export type RoomAction =
  | { type: "join"; info: JoinInfo }
  | { type: "leave" }
  | { type: "update_settings"; settings: Partial<RoomSettings> }
  | { type: "transfer_host"; to: PlayerId }
  | { type: "start" }
  | { type: "submit"; value: unknown }
  | { type: "close" }
  | { type: "force_close" }
  | { type: "next" }
  | { type: "next_round" }
  | { type: "rematch" }
  | { type: "to_lobby" };

const isAvatar = (a: unknown): a is Avatar =>
  !!a && typeof a === "object" && (AVATAR_SHAPES as readonly string[]).includes((a as Avatar).shape) && (AVATAR_COLORS as readonly string[]).includes((a as Avatar).color);
const isAgeBand = (b: unknown): b is AgeBandId => AGE_BANDS.some((x) => x.id === b);
const present = (s: RoomState) => s.players.filter((p) => !p.left);

export function createRoomState(code: string, hostId: PlayerId, info: JoinInfo, seed: number, now: number): RoomState | { error: string } {
  const name = sanitizeName(info.name ?? "", ROOM_LIMITS.maxNameLength);
  if (!name) return { error: "name_required" };
  const host: RoomPlayer = { id: hostId, name, avatar: isAvatar(info.avatar) ? info.avatar : nextAvatar([]), ageBand: isAgeBand(info.ageBand) ? info.ageBand : undefined, joinedAt: now, left: false };
  return { code, status: "lobby", hostId, players: [host], settings: DEFAULT_ROOM_SETTINGS, seed, match: 0, roundIndex: 0, totalRounds: 0, round: null, history: [], teams: [], usedIds: [] };
}

/** Jeux possibles pour la tablée présente (certains demandent 3 joueurs). */
export function playableGames(playerCount: number, mix = false): MultiGameId[] {
  return MULTI_GAME_IDS.filter((id) => playerCount >= MULTI_GAMES[id].minPlayers && (!mix || MULTI_GAMES[id].inMix !== false));
}

function rngFor(state: RoomState, roundIndex: number) {
  return createRng((state.seed ^ Math.imul(state.match * 97 + roundIndex + 1, 2654435761)) >>> 0);
}

/** Prépare la manche `roundIndex` : jeu (choisi au hasard en Mix), contenus pour toute la tablée. */
function planRound(state: RoomState, roundIndex: number, now: number): RoomState | null {
  const players = present(state);
  const rng = rngFor(state, roundIndex);
  const mix = state.settings.mode === "mix";
  const used = new Set(state.usedIds);
  const candidates = mix ? playableGames(players.length, true) : [state.settings.mode as MultiGameId];
  const history = state.history.map((h) => h.gameId);
  const tried = new Set<MultiGameId>();
  while (tried.size < candidates.length) {
    const pool = candidates.filter((id) => !tried.has(id)).map((id) => ({ id, family: getGame(id).meta.family, players: { min: MULTI_GAMES[id].minPlayers, max: 99 }, supports: { shared: true, local: true, remote: true } }));
    const gameId = (mix ? pickNextGame(pool, history, rng) : candidates.find((id) => !tried.has(id))) as MultiGameId | null;
    if (!gameId) break;
    tried.add(gameId);
    const spec = MULTI_GAMES[gameId];
    // Blind test : l'organisateur est le DJ, il ne joue pas cette manche.
    const roundPlayers = spec.djHost ? players.filter((p) => p.id !== state.hostId) : players;
    if (roundPlayers.length === 0) continue;
    const items = spec.build({ players: roundPlayers, count: spec.count(state.settings.length, mix), rng, difficulty: state.settings.difficulty, usedIds: used });
    if (items.length === 0) continue;
    const round: RoomRound = { gameId, state: createSimultaneous(roundPlayers, items, state.settings.timerSeconds, now) };
    return { ...state, status: "playing", roundIndex, round, usedIds: [...state.usedIds, ...items.map((i) => i.id)] };
  }
  return null;
}

function startMatch(state: RoomState, now: number): ReduceResult<RoomState> {
  const players = present(state).map((p) => ({ ...p }));
  if (players.length < ROOM_LIMITS.minPlayers) return { ok: false, error: "not_enough_players" };
  if (state.settings.mode !== "mix" && players.length < MULTI_GAMES[state.settings.mode].minPlayers) return { ok: false, error: "not_enough_players" };
  const participation = state.settings.participation === "teams" && players.length < MIN_TEAM_PLAYERS ? "solo" : state.settings.participation;
  const base: RoomState = {
    ...state,
    players,
    match: state.match + 1,
    history: [],
    teams: participation === "teams" ? buildTeams(players) : [],
    settings: { ...state.settings, participation },
    totalRounds: state.settings.mode === "mix" ? MIX_ROUNDS[state.settings.length] : 1,
  };
  const planned = planRound(base, 0, now);
  return planned ? { ok: true, state: planned } : { ok: false, error: "no_content" };
}

/** Fin de la manche : scores normalisés sur 100 (tous les jeux pèsent autant), puis entracte ou fin. */
function finishRound(state: RoomState): RoomState {
  const round = state.round!;
  const raw = round.state.scores;
  const max = simultaneousMax(round.state);
  const record: RoundRecord = { gameId: round.gameId, raw, max, normalized: normalize(raw, max) };
  const history = [...state.history, record];
  const last = state.roundIndex + 1 >= state.totalRounds;
  return { ...state, history, status: last ? "finished" : "intermission" };
}

export function totalsOf(state: Pick<RoomState, "players" | "history">): Record<PlayerId, number> {
  const totals: Record<PlayerId, number> = {};
  state.players.forEach((p) => (totals[p.id] = state.history.reduce((sum, h) => sum + (h.normalized[p.id] ?? 0), 0)));
  return totals;
}

function setActive(state: RoomState, players: RoomPlayer[], ctx: ActionContext): RoomState["round"] {
  if (!state.round || state.status !== "playing") return state.round;
  const spec = MULTI_GAMES[state.round.gameId];
  const r = reduceSimultaneous(spec.rules, state.round.state, { type: "set_active", activeIds: players.filter((p) => !p.left).map((p) => p.id) }, ctx);
  return r.ok ? { ...state.round, state: r.state } : state.round;
}

export function reduceRoom(state: RoomState, actor: PlayerId, action: RoomAction, ctx: ActionContext): ReduceResult<RoomState> {
  const me = state.players.find((p) => p.id === actor);
  const isHost = state.hostId === actor;
  const ok = (s: RoomState): ReduceResult<RoomState> => ({ ok: true, state: s });

  if (action.type === "join") {
    if (me && !me.left) return { ok: false, error: "already_joined" };
    const name = sanitizeName(action.info.name ?? "", ROOM_LIMITS.maxNameLength);
    if (!name) return { ok: false, error: "name_required" };
    if (isNameTaken(name, present(state), actor)) return { ok: false, error: "name_taken" };
    if (me?.left) {
      // Retour d'un joueur parti : il retrouve sa place et ses points.
      const players = state.players.map((p) => (p.id === actor ? { ...p, name, left: false } : p));
      return ok({ ...state, players, round: setActive(state, players, ctx) });
    }
    if (state.status !== "lobby") return { ok: false, error: "game_in_progress" };
    if (present(state).length >= ROOM_LIMITS.maxPlayers) return { ok: false, error: "room_full" };
    const player: RoomPlayer = {
      id: actor,
      name,
      avatar: isAvatar(action.info.avatar) ? action.info.avatar : nextAvatar(present(state)),
      ageBand: isAgeBand(action.info.ageBand) ? action.info.ageBand : undefined,
      joinedAt: ctx.now,
      left: false,
    };
    return ok({ ...state, players: [...state.players, player] });
  }

  if (!me || me.left) return { ok: false, error: "not_a_member" };

  switch (action.type) {
    case "leave": {
      const candidates = state.players.filter((p) => !p.left && p.id !== actor).sort((a, b) => a.joinedAt - b.joinedAt);
      const hostId = isHost ? (candidates[0]?.id ?? state.hostId) : state.hostId;
      const players = state.status === "lobby" ? state.players.filter((p) => p.id !== actor) : state.players.map((p) => (p.id === actor ? { ...p, left: true } : p));
      return ok({ ...state, players, hostId, round: setActive(state, players, ctx) });
    }
    case "update_settings": {
      if (!isHost) return { ok: false, error: "host_only" };
      if (state.status !== "lobby" && state.status !== "finished") return { ok: false, error: "game_in_progress" };
      const s = action.settings;
      let timerSeconds = state.settings.timerSeconds;
      if (s.timerSeconds === null) timerSeconds = null;
      else if (s.timerSeconds !== undefined && (ROOM_TIMERS as readonly number[]).includes(s.timerSeconds)) timerSeconds = s.timerSeconds;
      const settings: RoomSettings = {
        mode: s.mode === "mix" || isMultiGameId(s.mode) ? s.mode : state.settings.mode,
        length: s.length && ROOM_LENGTHS.includes(s.length) ? s.length : state.settings.length,
        difficulty: s.difficulty !== undefined && [1, 2, 3, 4, 5].includes(s.difficulty) ? s.difficulty : state.settings.difficulty,
        timerSeconds,
        participation: s.participation && ["solo", "teams", "coop"].includes(s.participation) ? s.participation : state.settings.participation,
      };
      return ok({ ...state, settings });
    }
    case "transfer_host": {
      if (!isHost) return { ok: false, error: "host_only" };
      if (!present(state).some((p) => p.id === action.to)) return { ok: false, error: "unknown_player" };
      return ok({ ...state, hostId: action.to });
    }
    case "start":
      if (!isHost) return { ok: false, error: "host_only" };
      if (state.status !== "lobby") return { ok: false, error: "wrong_status" };
      return startMatch(state, ctx.now);
    case "rematch":
      if (!isHost) return { ok: false, error: "host_only" };
      if (state.status !== "finished") return { ok: false, error: "wrong_status" };
      return startMatch(state, ctx.now);
    case "to_lobby":
      // Après une partie : retour au salon d'attente pour changer de jeu ou de réglages.
      if (!isHost) return { ok: false, error: "host_only" };
      if (state.status !== "finished") return { ok: false, error: "wrong_status" };
      return ok({ ...state, status: "lobby", round: null, roundIndex: 0, totalRounds: 0, history: [], teams: [] });
    case "next_round": {
      if (!isHost) return { ok: false, error: "host_only" };
      if (state.status !== "intermission") return { ok: false, error: "wrong_status" };
      const planned = planRound(state, state.roundIndex + 1, ctx.now);
      // Plus rien à jouer (bibliothèque épuisée) : la partie se termine proprement.
      return ok(planned ?? { ...state, status: "finished", totalRounds: state.roundIndex + 1 });
    }
    case "submit":
    case "close":
    case "force_close":
    case "next": {
      if (state.status !== "playing" || !state.round) return { ok: false, error: "wrong_status" };
      if ((action.type === "next" || action.type === "force_close") && !isHost) return { ok: false, error: "host_only" };
      const spec = MULTI_GAMES[state.round.gameId];
      const simAction: SimultaneousAction = action.type === "submit" ? { type: "submit", playerId: actor, value: action.value } : { type: action.type };
      const r = reduceSimultaneous(spec.rules, state.round.state, simAction, ctx);
      if (!r.ok) return r;
      const next = { ...state, round: { ...state.round, state: r.state } };
      return ok(r.state.phase === "finished" ? finishRound(next) : next);
    }
  }
}

/* ─── Projections ─────────────────────────────────────────────────────── */

export interface RoundPublicView {
  gameId: MultiGameId;
  phase: SimultaneousPhase;
  index: number;
  total: number;
  item: unknown;
  deadline: number | null;
  timerSeconds: number | null;
  answeredIds: PlayerId[];
  activeIds: PlayerId[];
  /** Points de la manche en cours. */
  scores: Record<PlayerId, number>;
  /** Seulement après la révélation : la réponse, les réponses de chacun et les points gagnés. */
  reveal: null | { item: unknown; submissions: Record<PlayerId, unknown>; points: Record<PlayerId, number> };
}

export interface RoomPublicView {
  code: string;
  status: RoomStatus;
  hostId: PlayerId;
  players: { id: PlayerId; name: string; avatar: Avatar; left: boolean }[];
  settings: RoomSettings;
  roundIndex: number;
  totalRounds: number;
  round: RoundPublicView | null;
  history: { gameId: string; normalized: Record<PlayerId, number> }[];
  totals: Record<PlayerId, number>;
  teams: Team[];
  teamTotals: Record<string, number>;
  collective: { score: number; max: number; perRound: number[] };
}

function roundView(round: RoomRound): RoundPublicView {
  const s = round.state;
  const spec = MULTI_GAMES[round.gameId];
  const item = s.items[s.index];
  const subs = s.submissions[s.index];
  const revealed = s.phase !== "question";
  return {
    gameId: round.gameId,
    phase: s.phase,
    index: s.index,
    total: s.items.length,
    item: spec.publicItem(item),
    deadline: s.deadline,
    timerSeconds: s.timerSeconds,
    answeredIds: Object.keys(subs),
    activeIds: s.activeIds,
    scores: s.scores,
    reveal: revealed
      ? { item: spec.revealItem(item), submissions: Object.fromEntries(Object.entries(subs).map(([id, x]) => [id, x.value])), points: s.points[s.index] ?? {} }
      : null,
  };
}

/** Vue commune à tous les membres : jamais d'âge, jamais de réponse avant la révélation. */
export function roomPublicView(state: RoomState): RoomPublicView {
  return {
    code: state.code,
    status: state.status,
    hostId: state.hostId,
    players: state.players.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, left: p.left })),
    settings: state.settings,
    roundIndex: state.roundIndex,
    totalRounds: state.totalRounds,
    round: state.round ? roundView(state.round) : null,
    history: state.history.map((h) => ({ gameId: h.gameId, normalized: h.normalized })),
    totals: totalsOf(state),
    teams: state.teams,
    teamTotals: teamTotals({ teams: state.teams, history: state.history }),
    collective: collectiveScore({ players: state.players.filter((p) => !p.left), history: state.history }),
  };
}

export interface RoomPrivateView {
  me: PlayerId;
  /** Ma réponse à l'élément en cours (pour la réafficher après un rechargement). */
  mine: unknown;
  /** Blind test : ce que seul le DJ (l'organisateur) voit pour lancer le morceau. */
  dj: unknown;
}

export function roomPrivateView(state: RoomState, playerId: PlayerId): RoomPrivateView {
  const s = state.round?.state;
  const mine = s && state.status === "playing" ? (s.submissions[s.index]?.[playerId]?.value ?? null) : null;
  const spec = state.round ? MULTI_GAMES[state.round.gameId] : null;
  const dj = s && spec?.djHost && spec.djItem && playerId === state.hostId && state.status === "playing" ? spec.djItem(s.items[s.index]) : null;
  return { me: playerId, mine, dj };
}
