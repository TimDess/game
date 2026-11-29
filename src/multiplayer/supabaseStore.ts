import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PlayerId } from "@/engine/core/types";
import type { RoomState } from "./room";
import type { Broadcast, RoomRecord, RoomStore } from "./service";

/**
 * Stockage Supabase des salons, utilisé uniquement par le serveur avec la clé secrète.
 * Les écritures passent par les fonctions SQL create_room et commit_room : comparaison de version,
 * membres et diffusion Realtime dans la même transaction.
 */
export class SupabaseRoomStore implements RoomStore {
  constructor(private admin: SupabaseClient) {}

  async create(state: RoomState, members: PlayerId[], broadcasts: Broadcast[]) {
    const { data, error } = await this.admin.rpc("create_room", {
      p_code: state.code,
      p_status: state.status,
      p_state: state,
      p_members: members,
      p_messages: broadcasts,
    });
    if (error) throw new Error(`create_room: ${error.message}`);
    return data === true;
  }

  async load(code: string): Promise<RoomRecord | null> {
    const { data, error } = await this.admin.from("rooms").select("version, state").eq("code", code).maybeSingle();
    if (error) throw new Error(`load: ${error.message}`);
    return data ? { version: data.version as number, state: data.state as RoomState } : null;
  }

  async commit(code: string, expectedVersion: number, state: RoomState, members: PlayerId[], broadcasts: Broadcast[]) {
    const { data, error } = await this.admin.rpc("commit_room", {
      p_code: code,
      p_expected_version: expectedVersion,
      p_status: state.status,
      p_state: state,
      p_members: members,
      p_messages: broadcasts,
    });
    if (error) throw new Error(`commit_room: ${error.message}`);
    return data === true;
  }
}
