import { allQuizItems } from "@/content";
import { selectDeck, youngestPlayer, type DifficultyLevel } from "@/content/select";
import { createRng } from "@/engine/core/rng";
import { isNameTaken, nextAvatar, sanitizeName } from "@/engine/core/players";
import { AGE_BANDS, AVATAR_COLORS, AVATAR_SHAPES, type ActionContext, type AgeBandId, type Avatar, type Player, type PlayerId, type ReduceResult } from "@/engine/core/types";
import { prepareQuestion } from "@/engine/mechanics/answer/reducer";
import { createSimState, reduceSim, simPrivateView, simPublicView, type SimPrivateView, type SimPublicView, type SimState } from "@/engine/mechanics/answer/simultaneous";

/**
 * Salon multijoueur : lobby, organisateur, réglages, partie de quiz simultanée.
 * Reducer pur et déterministe, exécuté uniquement par le serveur (qui fait autorité).
 * L'acteur de chaque action est l'identité authentifiée, jamais une valeur envoyée par le client.
 */

export const ROOM_LIMITS = { minPlayers: 2, maxPlayers: 16, maxNameLength: 16 } as const;
export const QUESTION_COUNTS = [5, 10, 15] as const;
export const ROOM_TIMERS = [15, 20, 30] as const;

export interface RoomSettings {
  questions: (typeof QUESTION_COUNTS)[number];
  difficulty: DifficultyLevel;
  timerSeconds: (typeof ROOM_TIMERS)[number] | null;
}

export const DEFAULT_ROOM_SETTINGS: RoomSettings = { questions: 10, difficulty: 3, timerSeconds: 20 };

export interface RoomPlayer extends Player {
  joinedAt: number;
  /** Parti en cours de partie : garde ses points, n'est plus attendu. */
  left: boolean;
}

export type RoomStatus = "lobby" | "playing" | "finished";

export interface RoomState {
  code: string;
  status: RoomStatus;
  hostId: PlayerId;
  players: RoomPlayer[];
  settings: RoomSettings;
  seed: number;
  /** Nombre de parties lancées dans ce salon (graine différente à chaque revanche). */
  round: number;
  game: SimState | null;
  /** Identifiants de questions déjà posées dans ce salon (pas de répétition à la revanche). */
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
  | { type: "answer"; choice: number }
  | { type: "close" }
  | { type: "force_close" }
  | { type: "next" }
  | { type: "rematch" };

const isAvatar = (a: unknown): a is Avatar =>
  !!a && typeof a === "object" && (AVATAR_SHAPES as readonly string[]).includes((a as Avatar).shape) && (AVATAR_COLORS as readonly string[]).includes((a as Avatar).color);
const isAgeBand = (b: unknown): b is AgeBandId => AGE_BANDS.some((x) => x.id === b);

export function createRoomState(code: string, hostId: PlayerId, info: JoinInfo, seed: number, now: number): RoomState | { error: string } {
  const name = sanitizeName(info.name ?? "", ROOM_LIMITS.maxNameLength);
  if (!name) return { error: "name_required" };
  const host: RoomPlayer = { id: hostId, name, avatar: isAvatar(info.avatar) ? info.avatar : nextAvatar([]), ageBand: isAgeBand(info.ageBand) ? info.ageBand : undefined, joinedAt: now, left: false };
  return { code, status: "lobby", hostId, players: [host], settings: DEFAULT_ROOM_SETTINGS, seed, round: 0, game: null, usedIds: [] };
}

const present = (s: RoomState) => s.players.filter((p) => !p.left);

function pickQuestions(state: RoomState) {
  const rng = createRng((state.seed ^ Math.imul(state.round + 1, 2654435761)) >>> 0);
  const players = present(state);
  const reference = youngestPlayer(players);
  const deck = selectDeck(allQuizItems(), {
    turnPlayers: Array.from({ length: state.settings.questions }, () => reference),
    players,
    rng,
    difficulty: state.settings.difficulty,
    recentIds: new Set(state.usedIds),
  });
  return deck.map((item) => prepareQuestion(item, rng));
}

/** Organisateur suivant : le joueur présent arrivé le plus tôt. */
function nextHost(players: RoomPlayer[], leavingId: PlayerId): PlayerId | null {
  const candidates = players.filter((p) => !p.left && p.id !== leavingId).sort((a, b) => a.joinedAt - b.joinedAt);
  return candidates[0]?.id ?? null;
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
      const game = state.game ? reduceSim(state.game, { type: "set_active", activeIds: players.filter((p) => !p.left).map((p) => p.id) }, ctx) : null;
      return ok({ ...state, players, game: game && game.ok ? game.state : state.game });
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
      const host = isHost ? nextHost(state.players, actor) : state.hostId;
      const players = state.status === "lobby" ? state.players.filter((p) => p.id !== actor) : state.players.map((p) => (p.id === actor ? { ...p, left: true } : p));
      let game = state.game;
      if (game && state.status === "playing") {
        const r = reduceSim(game, { type: "set_active", activeIds: players.filter((p) => !p.left).map((p) => p.id) }, ctx);
        if (r.ok) game = r.state;
      }
      return ok({ ...state, players, hostId: host ?? state.hostId, game });
    }
    case "update_settings": {
      if (!isHost) return { ok: false, error: "host_only" };
      if (state.status !== "lobby" && state.status !== "finished") return { ok: false, error: "game_in_progress" };
      const s = action.settings;
      let timerSeconds = state.settings.timerSeconds;
      if (s.timerSeconds === null) timerSeconds = null;
      else if (s.timerSeconds !== undefined && (ROOM_TIMERS as readonly number[]).includes(s.timerSeconds)) timerSeconds = s.timerSeconds;
      const settings: RoomSettings = {
        questions: s.questions !== undefined && (QUESTION_COUNTS as readonly number[]).includes(s.questions) ? s.questions : state.settings.questions,
        difficulty: s.difficulty !== undefined && [1, 2, 3, 4, 5].includes(s.difficulty) ? s.difficulty : state.settings.difficulty,
        timerSeconds,
      };
      return ok({ ...state, settings });
    }
    case "transfer_host": {
      if (!isHost) return { ok: false, error: "host_only" };
      if (!present(state).some((p) => p.id === action.to)) return { ok: false, error: "unknown_player" };
      return ok({ ...state, hostId: action.to });
    }
    case "start":
    case "rematch": {
      if (!isHost) return { ok: false, error: "host_only" };
      if (action.type === "start" && state.status !== "lobby") return { ok: false, error: "wrong_status" };
      if (action.type === "rematch" && state.status !== "finished") return { ok: false, error: "wrong_status" };
      const players = present(state).map((p) => ({ ...p }));
      if (players.length < ROOM_LIMITS.minPlayers) return { ok: false, error: "not_enough_players" };
      const next = { ...state, players, round: state.round + 1 };
      const questions = pickQuestions(next);
      if (questions.length === 0) return { ok: false, error: "no_content" };
      const game = createSimState(players, questions, state.settings.timerSeconds, ctx.now);
      return ok({ ...next, status: "playing", game, usedIds: [...state.usedIds, ...questions.map((q) => q.id)] });
    }
    case "answer":
    case "close":
    case "force_close":
    case "next": {
      if (state.status !== "playing" || !state.game) return { ok: false, error: "wrong_status" };
      if ((action.type === "next" || action.type === "force_close") && !isHost) return { ok: false, error: "host_only" };
      const simAction = action.type === "answer" ? { type: "answer" as const, playerId: actor, choice: action.choice } : { type: action.type };
      const r = reduceSim(state.game, simAction, ctx);
      if (!r.ok) return r;
      return ok({ ...state, game: r.state, status: r.state.phase === "finished" ? "finished" : "playing" });
    }
  }
}

/* ─── Projections ─────────────────────────────────────────────────────── */

export interface RoomPublicView {
  code: string;
  status: RoomStatus;
  hostId: PlayerId;
  players: { id: PlayerId; name: string; avatar: Avatar; left: boolean }[];
  settings: RoomSettings;
  game: SimPublicView | null;
}

/** Vue commune à tous les membres : jamais d'âge, jamais de bonne réponse avant la révélation. */
export function roomPublicView(state: RoomState): RoomPublicView {
  return {
    code: state.code,
    status: state.status,
    hostId: state.hostId,
    players: state.players.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, left: p.left })),
    settings: state.settings,
    game: state.game ? simPublicView(state.game) : null,
  };
}

export interface RoomPrivateView {
  me: PlayerId;
  game: SimPrivateView | null;
}

export function roomPrivateView(state: RoomState, playerId: PlayerId): RoomPrivateView {
  return { me: playerId, game: state.game ? simPrivateView(state.game, playerId) : null };
}
