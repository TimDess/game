import { t } from "@/i18n";

type ErrorKey = keyof typeof t.account.errors;

/** Traduit une erreur Supabase Auth en message compréhensible (jamais le message technique brut). */
export function authErrorMessage(error: { code?: string; message?: string; status?: number } | null | undefined): string {
  if (!error) return t.account.errors.unknown;
  const code = error.code ?? "";
  const message = (error.message ?? "").toLowerCase();
  const map: Record<string, ErrorKey> = {
    invalid_credentials: "invalid_credentials",
    email_not_confirmed: "email_not_confirmed",
    user_already_exists: "user_already_exists",
    email_exists: "user_already_exists",
    weak_password: "weak_password",
    over_email_send_rate_limit: "rate_limit",
    over_request_rate_limit: "rate_limit",
    email_address_not_authorized: "email_not_authorized",
    email_address_invalid: "invalid_email",
    validation_failed: "invalid_email",
    unexpected_failure: "signup_refused",
    // Refus de la base (règle des 15 ans dans le déclencheur d'inscription) : code Postgres check_violation.
    "23514": "signup_refused",
  };
  if (map[code]) return t.account.errors[map[code]];
  if (message.includes("database error saving new user")) return t.account.errors.signup_refused;
  if (message.includes("invalid login")) return t.account.errors.invalid_credentials;
  if (message.includes("not authorized")) return t.account.errors.email_not_authorized;
  if (message.includes("rate limit")) return t.account.errors.rate_limit;
  if (message.includes("fetch") || message.includes("network")) return t.account.errors.network;
  if ((error.status ?? 0) >= 500) return t.account.errors.server;
  return t.account.errors.unknown;
}
