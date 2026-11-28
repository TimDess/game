import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { createRouteClient } from "@/lib/supabase/server";

/** Seules les redirections internes sont acceptées (pas de redirection ouverte vers un autre site). */
function safeNext(raw: string | null): string {
  return raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.includes("\\") ? raw : "/compte";
}

/**
 * Arrivée depuis un lien reçu par email (confirmation d'inscription, nouveau mot de passe).
 * Deux formats sont acceptés : `token_hash` (fonctionne sur n'importe quel appareil) et `code`
 * (flux PKCE, valable dans le navigateur qui a fait la demande).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const supabase = await createRouteClient();
  if (!supabase) return NextResponse.redirect(new URL("/compte", origin));

  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    return NextResponse.redirect(new URL(error ? "/compte?lien=invalide" : `${next}${next.includes("?") ? "&" : "?"}confirme=1`, origin));
  }
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // Lien ouvert sur un autre appareil : l'email est confirmé, mais il faut se connecter ici.
    return NextResponse.redirect(new URL(error ? "/compte?confirme=autre-appareil" : `${next}${next.includes("?") ? "&" : "?"}confirme=1`, origin));
  }
  return NextResponse.redirect(new URL("/compte?lien=invalide", origin));
}
