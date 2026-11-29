/**
 * Configuration publique de Supabase (URL du projet et clé « publishable »).
 * Ces deux valeurs sont faites pour le navigateur : elles ne donnent accès qu'à ce que
 * les règles RLS autorisent. Sans elles, l'application fonctionne sans comptes.
 * Les noms doivent rester écrits en entier : Next.js les remplace au moment du build.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export const supabaseConfig = url && publishableKey ? { url, publishableKey } : null;
export const isSupabaseConfigured = supabaseConfig !== null;
