import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";

/**
 * Client Supabase pour les Route Handlers : agit au nom du joueur connecté (cookies de session),
 * donc soumis aux règles RLS. Peut renouveler la session et réécrire les cookies.
 */
export async function createRouteClient(): Promise<SupabaseClient | null> {
  if (!supabaseConfig) return null;
  const store = await cookies();
  return createServerClient(supabaseConfig.url, supabaseConfig.publishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => list.forEach(({ name, value, options }) => store.set(name, value, options)),
    },
  });
}

/**
 * Client administrateur (clé secrète) : ignore la RLS. Serveur uniquement, réservé aux actions
 * qu'un joueur ne peut pas faire lui-même (supprimer son compte d'authentification).
 * La clé n'a jamais de préfixe NEXT_PUBLIC_ : elle n'est donc jamais envoyée au navigateur.
 */
export function createAdminClient(): SupabaseClient | null {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!supabaseConfig || !secret) return null;
  return createClient(supabaseConfig.url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
}
