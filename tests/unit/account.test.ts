import { describe, expect, it } from "vitest";
import { allQuizItems, registerPublishedContent } from "@/content";
import type { Player } from "@/engine/core/types";
import { validateSignUp } from "@/features/account/api";
import { authErrorMessage } from "@/features/account/errors";
import { summarizeParty } from "@/features/account/sync";
import { mergeSavedTables, type SavedTable } from "@/features/local-party/savedTables";
import { createParty, type PartyState } from "@/games/party";
import { t } from "@/i18n";

const table = (id: string, name: string, savedAt: number): SavedTable => ({
  id,
  name,
  savedAt,
  players: [{ id: "p", name: "Léa", avatar: { shape: "round", color: "sage" } }],
  settings: { mode: "mix", format: "quick", difficulty: 3, timerSeconds: null },
});

describe("fusion des tablées (appareil et compte)", () => {
  it("garde une tablée par nom, la plus récente", () => {
    const merged = mergeSavedTables([table("l1", "Noël chez mamie", 200), table("l2", "Vendredi", 50)], [table("r1", "noël chez Mamie ", 100), table("r2", "Été", 300)]);
    expect(merged.map((m) => m.id)).toEqual(["r2", "l1", "l2"]);
  });
  it("ne dépasse jamais 12 tablées", () => {
    const local = Array.from({ length: 10 }, (_, i) => table(`l${i}`, `L${i}`, i));
    const remote = Array.from({ length: 10 }, (_, i) => table(`r${i}`, `R${i}`, 100 + i));
    expect(mergeSavedTables(local, remote)).toHaveLength(12);
  });
});

describe("inscription", () => {
  const ok = { email: "lea@exemple.fr", password: "motdepasse", displayName: "Léa", ageBand: "26-40", adultOk: true };
  it("accepte un formulaire complet", () => expect(validateSignUp(ok)).toBeNull());
  it("refuse sans confirmation des 15 ans ou avec une tranche plus jeune", () => {
    expect(validateSignUp({ ...ok, adultOk: false })).toBe(t.account.errors.age_required);
    expect(validateSignUp({ ...ok, ageBand: "11-14" })).toBe(t.account.errors.age_required);
  });
  it("refuse un email, un mot de passe ou un nom invalides", () => {
    expect(validateSignUp({ ...ok, email: "lea" })).toBe(t.account.errors.invalid_email);
    expect(validateSignUp({ ...ok, password: "court" })).toBe(t.account.errors.password_too_short);
    expect(validateSignUp({ ...ok, displayName: "  " })).toBe(t.account.errors.name_required);
  });
  it("traduit les erreurs de Supabase Auth, sans jamais montrer le message technique", () => {
    expect(authErrorMessage({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe(t.account.errors.invalid_credentials);
    expect(authErrorMessage({ message: "Database error saving new user" })).toBe(t.account.errors.signup_refused);
    expect(authErrorMessage({ code: "over_email_send_rate_limit" })).toBe(t.account.errors.rate_limit);
    // Réponse réelle de Supabase quand la base refuse une inscription sous 15 ans.
    expect(authErrorMessage({ code: "23514", message: "Un compte est réservé aux 15 ans et plus.", status: 500 })).toBe(t.account.errors.signup_refused);
    expect(authErrorMessage({ code: "something_new", message: "boom" })).toBe(t.account.errors.unknown);
  });
});

describe("historique", () => {
  const players: Player[] = [
    { id: "a", name: "Ana", avatar: { shape: "round", color: "sage" }, ageBand: "26-40" },
    { id: "b", name: "Bob", avatar: { shape: "tile", color: "rose" }, ageBand: "71+" },
  ];
  it("résume une partie sans jamais inclure l'âge des joueurs", () => {
    const party: PartyState = {
      ...createParty({ players, settings: { mode: "mix", format: "quick", difficulty: 3, timerSeconds: null }, seed: 42 }),
      phase: "finished",
      history: [{ gameId: "quiz", raw: { a: 100, b: 0 }, max: { a: 100, b: 100 }, normalized: { a: 100, b: 0 } }],
      totals: { a: 100, b: 0 },
    };
    const { clientId, summary } = summarizeParty(party);
    expect(clientId.length).toBeGreaterThanOrEqual(8);
    expect(summary.winners).toEqual(["Ana"]);
    expect(summary.games).toEqual(["quiz"]);
    expect(JSON.stringify(summary)).not.toContain("ageBand");
    // Même partie renvoyée : même identifiant (pas de doublon dans l'historique).
    expect(summarizeParty(party).clientId).toBe(clientId);
  });
});

describe("contenus publiés depuis la base", () => {
  it("ajoute un contenu valide aux pioches, ignore les invalides et les doublons", () => {
    const base = allQuizItems().length;
    const valid = { ...allQuizItems()[0], id: "quiz-depuis-la-base", prompt: "Question venue de la base ?" };
    const added = registerPublishedContent([valid, { ...valid, id: "quiz-invalide", answerIndex: 9 }, { game: "inconnu" }, allQuizItems()[1]]);
    expect(added).toBe(1);
    expect(allQuizItems()).toHaveLength(base + 1);
    expect(allQuizItems().find((q) => q.id === "quiz-depuis-la-base")?.review.status).toBe("published");
  });
});
