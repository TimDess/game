import type { PlayerId } from "@/engine/core/types";
import type { RoomState } from "./room";
import type { Broadcast, RoomRecord, RoomStore } from "./service";

/**
 * Stockage en mémoire, pour les tests et les tests de bout en bout (un seul processus serveur).
 * Même contrat que le stockage Supabase : création unique, « comparer puis écrire » sur la version.
 */
export class MemoryRoomStore implements RoomStore {
  rooms = new Map<string, RoomRecord & { members: PlayerId[] }>();
  sent: Broadcast[] = [];

  async create(state: RoomState, members: PlayerId[], broadcasts: Broadcast[]) {
    if (this.rooms.has(state.code)) return false;
    this.rooms.set(state.code, { version: 1, state: structuredClone(state), members });
    this.sent.push(...broadcasts);
    return true;
  }

  async load(code: string) {
    const r = this.rooms.get(code);
    return r ? { version: r.version, state: structuredClone(r.state) } : null;
  }

  async commit(code: string, expectedVersion: number, state: RoomState, members: PlayerId[], broadcasts: Broadcast[]) {
    const r = this.rooms.get(code);
    if (!r || r.version !== expectedVersion) return false;
    this.rooms.set(code, { version: expectedVersion + 1, state: structuredClone(state), members });
    this.sent.push(...broadcasts);
    return true;
  }
}

const globalKey = "__grandBazarMemoryRooms";
/** Instance partagée par le serveur de test (survit aux rechargements de modules en développement). */
export function sharedMemoryStore(): MemoryRoomStore {
  const g = globalThis as unknown as Record<string, MemoryRoomStore | undefined>;
  g[globalKey] ??= new MemoryRoomStore();
  return g[globalKey]!;
}
