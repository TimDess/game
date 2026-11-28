import { describe, expect, it } from "vitest";
import { audienceOf, bandMinAge, isRatingAllowed, UNKNOWN_AGE_ASSUMPTION } from "@/engine/core/age";
import { isNameTaken, nextAvatar, sanitizeName } from "@/engine/core/players";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";

const p = (id: string, ageBand?: Player["ageBand"]): Player => ({ id, name: id, avatar: { shape: "round", color: "sage" }, ageBand });

describe("rng", () => {
  it("est déterministe pour une même graine", () => {
    const a = createRng(42);
    const b = createRng(42);
    expect([a.next(), a.next(), a.int(10)]).toEqual([b.next(), b.next(), b.int(10)]);
  });
  it("mélange sans perdre ni dupliquer d'éléments, sans modifier l'original", () => {
    const items = [1, 2, 3, 4, 5, 6];
    const shuffled = createRng(7).shuffle(items);
    expect(shuffled.slice().sort()).toEqual(items);
    expect(items).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("refuse un max invalide", () => {
    expect(() => createRng(1).int(0)).toThrow();
  });
});

describe("âge et classification", () => {
  it("un âge inconnu est traité comme un enfant (prudence)", () => {
    expect(bandMinAge(undefined)).toBe(UNKNOWN_AGE_ASSUMPTION);
  });
  it("le plus jeune joueur fixe l'âge du groupe", () => {
    expect(audienceOf([p("a", "71+"), p("b", "6-10")]).youngestAge).toBe(6);
  });
  it("reste familial dès qu'un âge est inconnu ou qu'un mineur de moins de 15 ans est là", () => {
    expect(audienceOf([p("a", "26-40"), p("b")]).maxRating).toBe("family");
    expect(audienceOf([p("a", "26-40"), p("b", "11-14")]).maxRating).toBe("family");
  });
  it("n'autorise jamais le contenu adulte automatiquement", () => {
    const audience = audienceOf([p("a", "26-40"), p("b", "41-55")]);
    expect(audience.maxRating).toBe("teen");
    expect(isRatingAllowed("adult", audience.maxRating)).toBe(false);
  });
});

describe("joueurs", () => {
  it("attribue des avatars de couleurs distinctes", () => {
    const players: Player[] = [];
    for (let i = 0; i < 8; i++) players.push({ ...p(`p${i}`), avatar: nextAvatar(players) });
    expect(new Set(players.map((x) => x.avatar.color)).size).toBe(8);
  });
  it("nettoie les pseudos", () => {
    expect(sanitizeName("  Mamie    Jo  ", 16)).toBe("Mamie Jo");
    expect(sanitizeName("x".repeat(30), 16)).toHaveLength(16);
  });
  it("détecte un nom déjà pris sans tenir compte des accents ni de la casse", () => {
    expect(isNameTaken("ines", [{ ...p("1"), name: "Inès" }])).toBe(true);
    expect(isNameTaken("Inès", [{ ...p("1"), name: "Inès" }], "1")).toBe(false);
  });
});
