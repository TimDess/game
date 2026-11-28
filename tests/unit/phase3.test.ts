import { describe, expect, it } from "vitest";
import starterQuiz from "@/content/packs/starter-quiz.json";
import { allQuizItems } from "@/content";
import { selectDeck } from "@/content/select";
import { generationPenalty, tableDecades, youthDecades } from "@/engine/core/generations";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { checkImport } from "@/features/library/contentView";
import { parseSavedTables } from "@/features/local-party/savedTables";

const player = (id: string, ageBand?: Player["ageBand"]): Player => ({ id, name: id, avatar: { shape: "round", color: "sage" }, ageBand });

describe("générations", () => {
  it("estime les décennies de jeunesse à partir de la tranche d'âge", () => {
    expect(youthDecades("6-10", 2026)).toEqual(["2020s"]);
    expect(youthDecades("71+", 2026)).toContain("1960s");
    expect(youthDecades("41-55", 2026)).toEqual(expect.arrayContaining(["1980s", "1990s"]));
    expect(youthDecades(undefined)).toEqual([]);
  });
  it("liste les décennies présentes autour de la table, dans l'ordre", () => {
    const table = tableDecades([player("kid", "6-10"), player("mamie", "71+")], 2026);
    expect(table[0]).toBe("1960s");
    expect(table[table.length - 1]).toBe("2020s");
  });
  it("croisé : pour un enfant, une référence des grands-parents passe avant une de sa génération", () => {
    const kid = player("kid", "6-10");
    const ctx = { table: tableDecades([kid, player("mamie", "71+")]), served: new Map<string, number>() };
    expect(generationPenalty(["1960s"], kid, "crossed", ctx)).toBeLessThan(generationPenalty(["2020s"], kid, "crossed", ctx));
  });
  it("universel : préfère les contenus sans époque marquée", () => {
    const ctx = { table: [], served: new Map<string, number>() };
    expect(generationPenalty(undefined, player("a"), "universal", ctx)).toBeLessThan(generationPenalty(["1980s"], player("a"), "universal", ctx));
  });
  it("la sélection croisée sert aux jeunes des références des aînés", () => {
    const kid = player("kid", "11-14");
    const mamie = player("mamie", "71+");
    const deck = selectDeck(allQuizItems(), { turnPlayers: [kid, kid, kid], players: [kid, mamie], rng: createRng(3), difficulty: 2, generation: "crossed" });
    const own = youthDecades(kid.ageBand);
    const tagged = deck.filter((i) => (i.decades ?? []).length > 0);
    expect(tagged.length).toBeGreaterThan(0);
    tagged.forEach((i) => expect((i.decades ?? []).some((d) => !own.includes(d as (typeof own)[number]))).toBe(true));
  });
});

describe("thèmes", () => {
  const adults = [player("a", "26-40"), player("b", "41-55")];
  it("privilégie les thèmes choisis", () => {
    const deck = selectDeck(allQuizItems(), { turnPlayers: [...adults, ...adults], players: adults, rng: createRng(1), difficulty: 3, categories: ["geography"] });
    expect(deck.every((i) => i.category === "geography")).toBe(true);
  });
  it("complète avec d'autres thèmes si le choix ne suffit pas, sans répéter", () => {
    const turnPlayers = Array.from({ length: 12 }, () => adults[0]);
    const deck = selectDeck(allQuizItems(), { turnPlayers, players: adults, rng: createRng(1), difficulty: 3, categories: ["motorsport"] });
    expect(deck).toHaveLength(12);
    expect(deck.filter((i) => i.category === "motorsport").length).toBeGreaterThanOrEqual(2);
    expect(new Set(deck.map((i) => i.id)).size).toBe(12);
  });
});

describe("tablées enregistrées", () => {
  it("ignore les données abîmées au lieu de planter", () => {
    expect(parseSavedTables(null)).toEqual([]);
    expect(parseSavedTables("pas du json")).toEqual([]);
    expect(parseSavedTables(JSON.stringify([{ id: "x" }]))).toEqual([]);
  });
  it("relit une tablée valide", () => {
    const table = { id: "t1", name: "Noël", savedAt: 1, players: [player("a", "71+")], settings: { mode: "mix", format: "quick", difficulty: 2, timerSeconds: null } };
    expect(parseSavedTables(JSON.stringify([table]))).toHaveLength(1);
  });
});

describe("vérification d'import", () => {
  it("accepte un pack valide et signale les doublons avec la bibliothèque", () => {
    const result = checkImport(JSON.stringify(starterQuiz));
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.duplicates.length).toBe(result.count);
  });
  it("explique précisément les erreurs", () => {
    const broken = { ...starterQuiz, items: [{ ...starterQuiz.items[0], id: "nouveau", answerIndex: 9, sources: [] }] };
    const result = checkImport(JSON.stringify(broken));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.join(" ")).toMatch(/answerIndex|source/);
  });
  it("refuse un JSON illisible ou un format inconnu", () => {
    expect(checkImport("{").ok).toBe(false);
    expect(checkImport(JSON.stringify({ items: [{ game: "inconnu" }] })).ok).toBe(false);
  });
});
