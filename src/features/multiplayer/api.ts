import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getBrowserClient } from "@/lib/supabase/browser";
import { t } from "@/i18n";
import type { JoinInfo, RoomAction } from "@/multiplayer/room";
import type { Snapshot } from "@/multiplayer/service";

/** Transport : temps réel Supabase si les comptes sont configurés, sinon interrogation régulière (tests). */
export const transport: "realtime" | "polling" = isSupabaseConfigured ? "realtime" : "polling";

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; detail?: string };

export function errorMessage(code: string, detail?: string): string {
  const known = t.multi.errors[code];
  if (known) return known;
  // Code inconnu : on l'affiche pour pouvoir diagnostiquer (le détail n'existe que sur les aperçus).
  return `${t.multi.errors.unknown} (${code}${detail ? ` : ${detail}` : ""})`;
}

/** Une identité est nécessaire pour jouer : la session du compte, sinon un invité anonyme (sans email). */
export async function ensureIdentity(): Promise<ApiResult<string | null>> {
  const client = getBrowserClient();
  if (!client) return { ok: true, data: null }; // mode test : identité gérée par le serveur
  // Session vérifiée auprès de Supabase (pas seulement lue dans le navigateur) : une session
  // expirée ou celle d'un invité supprimé est remplacée par une nouvelle identité d'invité.
  const { data: checked } = await client.auth.getUser();
  if (checked.user) return { ok: true, data: checked.user.id };
  await client.auth.signOut({ scope: "local" });
  const { data: anon, error } = await client.auth.signInAnonymously();
  if (error || !anon.user) return { ok: false, error: error?.code === "anonymous_provider_disabled" ? "anonymous_off" : "unknown" };
  return { ok: true, data: anon.user.id };
}

async function call<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json", ...init?.headers } });
    const body = (await response.json().catch(() => ({}))) as T & { error?: string; detail?: string };
    return response.ok ? { ok: true, data: body } : { ok: false, error: body.error ?? `http_${response.status}`, detail: body.detail };
  } catch {
    return { ok: false, error: "network" };
  }
}

export interface RoomResponse {
  code: string;
  snapshot: Snapshot;
}

export const api = {
  create: (info: JoinInfo) => call<RoomResponse>("/api/salons", { method: "POST", body: JSON.stringify(info) }),
  peek: (code: string) => call<{ hostName: string; players: number; status: string }>(`/api/salons/${code}`),
  join: (code: string, info: JoinInfo) => call<RoomResponse>(`/api/salons/${code}/rejoindre`, { method: "POST", body: JSON.stringify(info) }),
  act: (code: string, action: RoomAction) => call<RoomResponse>(`/api/salons/${code}/actions`, { method: "POST", body: JSON.stringify(action) }),
  snapshot: (code: string) => call<RoomResponse>(`/api/salons/${code}/etat`),
};

const PROFILE_KEY = "gb.multiProfile.v1";
export function loadProfile(): { name: string; ageBand: string } {
  try {
    const raw = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "{}") as { name?: unknown; ageBand?: unknown };
    return { name: typeof raw.name === "string" ? raw.name : "", ageBand: typeof raw.ageBand === "string" ? raw.ageBand : "" };
  } catch {
    return { name: "", ageBand: "" };
  }
}
export function saveProfile(profile: { name: string; ageBand: string }): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    /* stockage indisponible : on redemandera le nom */
  }
}
