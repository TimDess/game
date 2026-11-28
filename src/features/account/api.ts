import { getBrowserClient } from "@/lib/supabase/browser";
import { t } from "@/i18n";
import { authErrorMessage } from "./errors";
import { refreshProfile } from "./store";
import { ACCOUNT_AGE_BANDS, type AccountAgeBand } from "./types";

export type Result = { ok: true; message?: string } | { ok: false; error: string };

const MIN_PASSWORD = 8;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function confirmUrl(next: string): string {
  return `${window.location.origin}/auth/confirm?next=${encodeURIComponent(next)}`;
}

export interface SignUpInput {
  email: string;
  password: string;
  displayName: string;
  ageBand: string;
  adultOk: boolean;
}

/** Vérifications du formulaire, avant tout envoi (la base revérifie la règle des 15 ans). Fonction pure. */
export function validateSignUp(input: SignUpInput): string | null {
  if (!EMAIL.test(input.email.trim())) return t.account.errors.invalid_email;
  if (input.password.length < MIN_PASSWORD) return t.account.errors.password_too_short;
  const name = input.displayName.trim();
  if (name.length < 1 || name.length > 32) return t.account.errors.name_required;
  if (!input.adultOk || !(ACCOUNT_AGE_BANDS as readonly string[]).includes(input.ageBand)) return t.account.errors.age_required;
  return null;
}

export async function signUp(input: SignUpInput): Promise<Result> {
  const invalid = validateSignUp(input);
  if (invalid) return { ok: false, error: invalid };
  const client = getBrowserClient();
  if (!client) return { ok: false, error: t.account.errors.unknown };
  const email = input.email.trim();
  const { data, error } = await client.auth.signUp({
    email,
    password: input.password,
    options: {
      emailRedirectTo: confirmUrl("/compte"),
      data: { display_name: input.displayName.trim(), age_band: input.ageBand as AccountAgeBand, adult_ok: true },
    },
  });
  if (error) return { ok: false, error: authErrorMessage(error) };
  // Sans confirmation d'email activée, la session arrive tout de suite.
  return { ok: true, message: data.session ? undefined : t.account.checkEmail(email) };
}

export async function signIn(email: string, password: string): Promise<Result> {
  const client = getBrowserClient();
  if (!client) return { ok: false, error: t.account.errors.unknown };
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  return error ? { ok: false, error: authErrorMessage(error) } : { ok: true };
}

export async function signOut(): Promise<void> {
  await getBrowserClient()?.auth.signOut();
}

export async function requestPasswordReset(email: string): Promise<Result> {
  if (!EMAIL.test(email.trim())) return { ok: false, error: t.account.errors.invalid_email };
  const client = getBrowserClient();
  if (!client) return { ok: false, error: t.account.errors.unknown };
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: confirmUrl("/compte/nouveau-mot-de-passe") });
  // Même message que le compte existe ou non (on ne révèle pas qui est inscrit), sauf limite atteinte.
  if (error && error.code?.includes("rate_limit")) return { ok: false, error: authErrorMessage(error) };
  return { ok: true, message: t.account.resetSent };
}

export async function updatePassword(password: string): Promise<Result> {
  if (password.length < MIN_PASSWORD) return { ok: false, error: t.account.errors.password_too_short };
  const client = getBrowserClient();
  if (!client) return { ok: false, error: t.account.errors.unknown };
  const { error } = await client.auth.updateUser({ password });
  return error ? { ok: false, error: authErrorMessage(error) } : { ok: true, message: t.account.newPasswordDone };
}

export async function updateDisplayName(userId: string, displayName: string): Promise<Result> {
  const name = displayName.trim();
  if (name.length < 1 || name.length > 32) return { ok: false, error: t.account.errors.name_required };
  const client = getBrowserClient();
  if (!client) return { ok: false, error: t.account.errors.unknown };
  const { error } = await client.from("profiles").update({ display_name: name }).eq("id", userId);
  if (error) return { ok: false, error: t.account.errors.server };
  await refreshProfile();
  return { ok: true, message: t.account.saved };
}

/** Suppression définitive : faite par le serveur (seul autorisé à effacer un compte d'authentification). */
export async function deleteAccount(): Promise<Result> {
  try {
    const response = await fetch("/api/compte/suppression", { method: "POST" });
    if (!response.ok) return { ok: false, error: t.account.errors.server };
    await getBrowserClient()?.auth.signOut({ scope: "local" });
    return { ok: true, message: t.account.deleted };
  } catch {
    return { ok: false, error: t.account.errors.network };
  }
}
