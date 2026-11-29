import type { PlayerId } from "@/engine/core/types";
import { generateRoomCode } from "./code";
import { createRoomState, reduceRoom, roomPrivateView, roomPublicView, type JoinInfo, type RoomAction, type RoomState } from "./room";

/**
 * Service de salon, côté serveur : charge l'état, applique l'action avec le reducer,
 * puis enregistre en « comparer puis écrire » sur la version (pas de double transition).
 * En cas de conflit (deux actions simultanées), on recharge et on réessaie.
 */

export interface Broadcast {
  topic: string;
  event: "state" | "private";
  payload: unknown;
}

export interface RoomRecord {
  version: number;
  state: RoomState;
}

export interface RoomStore {
  /** Crée le salon ; false si le code est déjà pris. */
  create(state: RoomState, memberIds: PlayerId[], broadcasts: Broadcast[]): Promise<boolean>;
  load(code: string): Promise<RoomRecord | null>;
  /** Écrit si la version n'a pas bougé ; false en cas de conflit. */
  commit(code: string, expectedVersion: number, state: RoomState, memberIds: PlayerId[], broadcasts: Broadcast[]): Promise<boolean>;
}

export const publicTopic = (code: string) => `room:${code}`;
export const privateTopic = (code: string, playerId: PlayerId) => `room:${code}:${playerId}`;

export interface Snapshot {
  version: number;
  serverNow: number;
  view: ReturnType<typeof roomPublicView>;
  me: ReturnType<typeof roomPrivateView>;
}

const members = (s: RoomState) => s.players.filter((p) => !p.left).map((p) => p.id);

/** Messages à diffuser après un changement : vue publique pour le salon, vue privée par joueur. */
export function broadcastsFor(state: RoomState, version: number, now: number): Broadcast[] {
  return [
    { topic: publicTopic(state.code), event: "state", payload: { version, serverNow: now, view: roomPublicView(state) } },
    ...members(state).map((id) => ({ topic: privateTopic(state.code, id), event: "private" as const, payload: { version, serverNow: now, me: roomPrivateView(state, id) } })),
  ];
}

export function snapshotFor(record: RoomRecord, playerId: PlayerId, now: number): Snapshot {
  return { version: record.version, serverNow: now, view: roomPublicView(record.state), me: roomPrivateView(record.state, playerId) };
}

export type ServiceResult = { ok: true; code: string; snapshot: Snapshot } | { ok: false; error: string };

export async function createRoom(
  store: RoomStore,
  hostId: PlayerId,
  info: JoinInfo,
  deps: { now: number; seed: number; randomBytes: (n: number) => Uint8Array },
): Promise<ServiceResult> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = generateRoomCode(deps.randomBytes);
    const state = createRoomState(code, hostId, info, deps.seed, deps.now);
    if ("error" in state) return { ok: false, error: state.error };
    if (await store.create(state, members(state), broadcastsFor(state, 1, deps.now))) {
      return { ok: true, code, snapshot: snapshotFor({ version: 1, state }, hostId, deps.now) };
    }
  }
  return { ok: false, error: "code_unavailable" };
}

export async function actOnRoom(store: RoomStore, code: string, actor: PlayerId, action: RoomAction, now: () => number): Promise<ServiceResult> {
  for (let attempt = 0; attempt < 4; attempt++) {
    const record = await store.load(code);
    if (!record) return { ok: false, error: "room_not_found" };
    const t = now();
    const result = reduceRoom(record.state, actor, action, { now: t });
    if (!result.ok) return result;
    const version = record.version + 1;
    if (await store.commit(code, record.version, result.state, members(result.state), broadcastsFor(result.state, version, t))) {
      return { ok: true, code, snapshot: snapshotFor({ version, state: result.state }, actor, t) };
    }
  }
  return { ok: false, error: "busy" };
}

export async function readSnapshot(store: RoomStore, code: string, playerId: PlayerId, now: number): Promise<ServiceResult> {
  const record = await store.load(code);
  if (!record) return { ok: false, error: "room_not_found" };
  const isMember = record.state.players.some((p) => p.id === playerId);
  if (!isMember) return { ok: false, error: "not_a_member" };
  return { ok: true, code, snapshot: snapshotFor(record, playerId, now) };
}

/** Aperçu avant de rejoindre : seulement de quoi afficher « Salon de Léa · 3 joueurs ». */
export async function peekRoom(store: RoomStore, code: string): Promise<{ ok: true; hostName: string; players: number; status: RoomState["status"] } | { ok: false; error: string }> {
  const record = await store.load(code);
  if (!record) return { ok: false, error: "room_not_found" };
  const s = record.state;
  return { ok: true, hostName: s.players.find((p) => p.id === s.hostId)?.name ?? "", players: members(s).length, status: s.status };
}
