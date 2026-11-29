import { useSyncExternalStore } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getBrowserClient } from "@/lib/supabase/browser";
import { PREFERENCE_EVENT } from "@/features/theme/preferences";
import { SAVED_TABLES_EVENT, type SavedTablesChange } from "@/features/local-party/savedTables";
import { pullPreferences, pushPreferences, pushSavedTableChange, syncSavedTables } from "./sync";
import type { AccountState, Profile } from "./types";

/*
 * État du compte, partagé par toute l'application (un seul abonnement à Supabase Auth par onglet).
 * Sans configuration Supabase, l'état reste « disabled » et rien n'est chargé.
 */

const SERVER_STATE: AccountState = isSupabaseConfigured ? { status: "loading" } : { status: "disabled" };
let state: AccountState = SERVER_STATE;
const listeners = new Set<() => void>();
let started = false;
let syncedUserId: string | null = null;

function setState(next: AccountState) {
  state = next;
  listeners.forEach((l) => l());
}

async function loadProfile(userId: string): Promise<Profile | null> {
  const client = getBrowserClient();
  if (!client) return null;
  const { data } = await client.from("profiles").select("id, display_name, avatar, age_band, role").eq("id", userId).maybeSingle();
  return (data as Profile | null) ?? null;
}

/** Recharge le profil (après une modification du nom, par exemple). */
export async function refreshProfile(): Promise<void> {
  if (state.status !== "signed-in") return;
  const profile = await loadProfile(state.userId);
  if (state.status === "signed-in") setState({ ...state, profile });
}

/** Démarre l'écoute de la session et la synchronisation. Idempotent. */
export function startAccount(): void {
  const client = getBrowserClient();
  if (started || !client) return;
  started = true;

  client.auth.onAuthStateChange((_event, session) => {
    // Supabase déconseille d'attendre d'autres appels dans ce rappel : on diffère le travail.
    setTimeout(async () => {
      const user = session?.user;
      if (!user || user.is_anonymous) {
        syncedUserId = null;
        setState({ status: "signed-out" });
        return;
      }
      const profile = await loadProfile(user.id);
      setState({ status: "signed-in", userId: user.id, email: user.email ?? null, profile });
      if (syncedUserId !== user.id) {
        syncedUserId = user.id;
        await Promise.allSettled([pullPreferences(client, user.id), syncSavedTables(client)]);
      }
    }, 0);
  });

  // Chaque modification faite sur l'appareil est recopiée sur le compte.
  window.addEventListener(PREFERENCE_EVENT, () => {
    if (state.status === "signed-in") void pushPreferences(client, state.userId);
  });
  window.addEventListener(SAVED_TABLES_EVENT, (event) => {
    if (state.status === "signed-in") void pushSavedTableChange(client, (event as CustomEvent<SavedTablesChange>).detail);
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  startAccount();
  return () => listeners.delete(listener);
}

export function useAccount(): AccountState {
  return useSyncExternalStore(subscribe, () => state, () => SERVER_STATE);
}

export function currentAccount(): AccountState {
  return state;
}
