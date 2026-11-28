import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseConfig } from "./config";

let client: SupabaseClient | null = null;

/**
 * Client Supabase du navigateur (un seul par onglet). La session est gardée dans des cookies
 * et renouvelée automatiquement par la bibliothèque. Renvoie null si les comptes ne sont pas configurés.
 */
export function getBrowserClient(): SupabaseClient | null {
  if (!supabaseConfig || typeof window === "undefined") return null;
  client ??= createBrowserClient(supabaseConfig.url, supabaseConfig.publishableKey);
  return client;
}
