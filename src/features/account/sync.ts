import type { SupabaseClient } from "@supabase/supabase-js";
import { AVATAR_COLORS, AVATAR_SHAPES, type Avatar } from "@/engine/core/types";
import {
  applyComfort,
  applyMotion,
  applyTheme,
  readPreference,
  STORAGE_KEYS,
  writePreference,
  type ComfortPreference,
  type MotionPreference,
  type ThemePreference,
} from "@/features/theme/preferences";
import { loadSavedTables, mergeSavedTables, parseSavedTables, replaceSavedTables, type SavedTable, type SavedTablesChange } from "@/features/local-party/savedTables";
import type { PartyState } from "@/games/party";
import { rankPlayers, winners } from "@/engine/scoring/ranking";
import type { HistoryEntry, HistorySummary } from "./types";

/*
 * Synchronisation « appareil d'abord » : tout reste utilisable hors ligne et sans compte.
 * Une fois connecté, les données locales et celles du compte sont fusionnées, puis chaque
 * modification faite sur l'appareil est recopiée sur le compte.
 */

const THEMES: ThemePreference[] = ["light", "dark", "system"];
const MOTIONS: MotionPreference[] = ["full", "reduced"];
const COMFORTS: ComfortPreference[] = ["normal", "large"];

function localPreferences() {
  return {
    theme: readPreference(STORAGE_KEYS.theme, "system", THEMES),
    motion: readPreference(STORAGE_KEYS.motion, "full", MOTIONS),
    comfort: readPreference(STORAGE_KEYS.comfort, "normal", COMFORTS),
  };
}

/** À la connexion : les réglages du compte s'appliquent ; s'il n'y en a pas, on envoie ceux de l'appareil. */
export async function pullPreferences(client: SupabaseClient, userId: string): Promise<void> {
  const { data, error } = await client.from("user_preferences").select("theme, motion, comfort").maybeSingle();
  if (error) return;
  if (!data) return pushPreferences(client, userId);
  const theme = THEMES.includes(data.theme) ? (data.theme as ThemePreference) : "system";
  const motion = MOTIONS.includes(data.motion) ? (data.motion as MotionPreference) : "full";
  const comfort = COMFORTS.includes(data.comfort) ? (data.comfort as ComfortPreference) : "normal";
  writePreference(STORAGE_KEYS.theme, theme, { silent: true });
  writePreference(STORAGE_KEYS.motion, motion, { silent: true });
  writePreference(STORAGE_KEYS.comfort, comfort, { silent: true });
  applyTheme(theme);
  applyMotion(motion);
  applyComfort(comfort);
}

export async function pushPreferences(client: SupabaseClient, userId: string): Promise<void> {
  await client.from("user_preferences").upsert({ user_id: userId, ...localPreferences() }, { onConflict: "user_id" });
}

interface RemoteTable {
  id: string;
  name: string;
  players: unknown;
  settings: unknown;
  updated_at: string;
}

const toLocal = (rows: RemoteTable[]): SavedTable[] =>
  parseSavedTables(JSON.stringify(rows.map((r) => ({ id: r.id, name: r.name, players: r.players, settings: r.settings, savedAt: Date.parse(r.updated_at) }))));

const isUuid = (id: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

/** Fusion à la connexion : chaque tablée existe ensuite des deux côtés, sous un identifiant commun. */
export async function syncSavedTables(client: SupabaseClient): Promise<void> {
  const { data, error } = await client.from("saved_tables").select("id, name, players, settings, updated_at");
  if (error || !data) return;
  const remote = toLocal(data as RemoteTable[]);
  const merged = mergeSavedTables(loadSavedTables(), remote);
  const result: SavedTable[] = [];
  for (const table of merged) {
    const sameRemote = remote.find((r) => r.name.trim().toLowerCase() === table.name.trim().toLowerCase());
    if (sameRemote && sameRemote.savedAt >= table.savedAt) {
      result.push(sameRemote);
      continue;
    }
    const saved = await upsertTable(client, table, sameRemote?.id);
    result.push(saved ?? table);
  }
  replaceSavedTables(result);
}

async function upsertTable(client: SupabaseClient, table: SavedTable, remoteId?: string): Promise<SavedTable | null> {
  const row = { name: table.name, players: table.players, settings: table.settings };
  const query = remoteId ? client.from("saved_tables").update(row).eq("id", remoteId) : client.from("saved_tables").insert(row);
  const { data, error } = await query.select("id, name, players, settings, updated_at").single();
  if (error || !data) return null;
  return toLocal([data as RemoteTable])[0] ?? null;
}

/** Recopie sur le compte une tablée enregistrée ou supprimée sur l'appareil. */
export async function pushSavedTableChange(client: SupabaseClient, change: SavedTablesChange): Promise<void> {
  if (change.type === "delete") {
    const query = client.from("saved_tables").delete();
    await (isUuid(change.table.id) ? query.eq("id", change.table.id) : query.ilike("name", change.table.name));
    return;
  }
  const { data } = await client.from("saved_tables").select("id").ilike("name", change.table.name).maybeSingle();
  const saved = await upsertTable(client, change.table, (data as { id: string } | null)?.id);
  if (!saved) return;
  // L'identifiant local devient celui du compte, pour pouvoir supprimer la tablée plus tard.
  replaceSavedTables(loadSavedTables().map((t) => (t.name.trim().toLowerCase() === saved.name.trim().toLowerCase() ? { ...t, id: saved.id } : t)));
}

const safeAvatar = (a: Avatar): Avatar => ({
  shape: (AVATAR_SHAPES as readonly string[]).includes(a.shape) ? a.shape : "round",
  color: (AVATAR_COLORS as readonly string[]).includes(a.color) ? a.color : "lilac",
});

/** Résumé d'une partie terminée : noms, pions et totaux uniquement (jamais d'âge). Fonction pure. */
export function summarizeParty(party: PartyState): { clientId: string; summary: HistorySummary } {
  const ranking = rankPlayers(party.players, party.totals);
  const coop = party.settings.participation === "coop";
  return {
    clientId: `p-${party.seed.toString(36)}-${party.history.length}-${party.players.length}`,
    summary: {
      players: ranking.map((r) => ({ name: r.player.name, avatar: safeAvatar(r.player.avatar), total: r.score })),
      games: party.history.map((h) => h.gameId),
      winners: coop || party.history.length === 0 ? [] : winners(ranking).map((r) => r.player.name),
    },
  };
}

/** Enregistre une partie terminée dans l'historique du compte (sans doublon en cas de renvoi). */
export async function recordParty(client: SupabaseClient, party: PartyState): Promise<boolean> {
  if (party.history.length === 0) return false;
  const { clientId, summary } = summarizeParty(party);
  const { error } = await client.from("game_history").upsert(
    {
      client_id: clientId,
      mode: party.settings.mode,
      format: party.settings.format,
      participation: party.settings.participation ?? "solo",
      rounds: party.history.length,
      summary,
    },
    { onConflict: "owner_id,client_id", ignoreDuplicates: true },
  );
  return !error;
}

export async function listHistory(client: SupabaseClient, limit = 20): Promise<HistoryEntry[]> {
  const { data, error } = await client
    .from("game_history")
    .select("id, played_at, mode, format, participation, rounds, summary")
    .order("played_at", { ascending: false })
    .limit(limit);
  return error || !data ? [] : (data as HistoryEntry[]);
}
