import { describe, expect, it } from "vitest";
import { STARTER_IMPOSTOR_PACK, STARTER_PERFORM_PACK, STARTER_REVEAL_PACK } from "@/content";
import type { Player } from "@/engine/core/types";
import { createDeduceState, deduceScores, reduceDeduce, roleOf, type DeduceState } from "@/engine/mechanics/deduce/reducer";
import { createPerformState, performMaxScores, performScores, reducePerform, type PerformState } from "@/engine/mechanics/perform/reducer";
import { createRevealState, reduceReveal, revealMaxScores, revealPoints, type RevealState } from "@/engine/mechanics/reveal/reducer";
import { createFaisLeDevinerRound } from "@/games/fais-le-deviner/setup";

const players: Player[] = ["ana", "bob", "chloe", "dan"].map((id, i) => ({ id, name: id, avatar: { shape: "round", color: (["apricot", "sage", "rose", "sky"] as const)[i] } }));
const ok = <S,>(r: { ok: true; state: S } | { ok: false; error: string }): S => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

describe("contenus", () => {
  it("les packs des nouveaux jeux sont chargés et valides", () => {
    expect(STARTER_REVEAL_PACK.items.length).toBeGreaterThanOrEqual(20);
    expect(STARTER_PERFORM_PACK.items.length).toBeGreaterThanOrEqual(50);
    expect(STARTER_IMPOSTOR_PACK.items.length).toBeGreaterThanOrEqual(30);
    STARTER_IMPOSTOR_PACK.items.forEach((p) => expect(p.word).not.toBe(p.closeWord));
  });
});

describe("Qui suis-je ?", () => {
  const card = { id: "c", answer: "Napoléon", clues: ["1", "2", "3", "4"] };
  it("rapporte moins à chaque indice supplémentaire", () => {
    expect([1, 2, 3, 4].map((n) => revealPoints(n, 4))).toEqual([100, 75, 50, 25]);
    expect([1, 2, 3].map((n) => revealPoints(n, 3))).toEqual([100, 67, 33]);
  });
  it("le lecteur tourne et ne peut pas marquer sur sa carte", () => {
    let s: RevealState = createRevealState(players, [card, { ...card, id: "d" }], 1);
    expect(s.readers).toEqual(["bob", "chloe"]);
    s = ok(reduceReveal(s, { type: "begin" }, { now: 0 }));
    expect(reduceReveal(s, { type: "found", playerId: "bob" }, { now: 0 })).toEqual({ ok: false, error: "reader_cannot_score" });
    s = ok(reduceReveal(s, { type: "next_clue" }, { now: 0 }));
    s = ok(reduceReveal(s, { type: "found", playerId: "dan" }, { now: 0 }));
    expect(s.scores.dan).toBe(75);
    s = ok(reduceReveal(s, { type: "next" }, { now: 0 }));
    s = ok(reduceReveal(s, { type: "begin" }, { now: 0 }));
    for (let i = 0; i < 3; i++) s = ok(reduceReveal(s, { type: "next_clue" }, { now: 0 }));
    expect(reduceReveal(s, { type: "next_clue" }, { now: 0 }).ok).toBe(false);
    s = ok(reduceReveal(s, { type: "nobody" }, { now: 0 }));
    s = ok(reduceReveal(s, { type: "next" }, { now: 0 }));
    expect(s.phase).toBe("finished");
    // Le maximum exclut les cartes que l'on lit soi-même.
    expect(revealMaxScores(s)).toEqual({ ana: 200, bob: 100, chloe: 100, dan: 200 });
  });
});

describe("Fais-le deviner", () => {
  const deck = Array.from({ length: 6 }, (_, i) => ({ id: `w${i}`, word: `Mot ${i}`, category: "Objets", forbidden: ["a", "b", "c", "d"] }));
  it("compte les cartes trouvées pendant le chrono, pas après", () => {
    let s: PerformState = createPerformState({ players: players.slice(0, 3), deck, variant: "taboo", turnSeconds: 45 });
    s = ok(reducePerform(s, { type: "begin" }, { now: 0 }));
    s = ok(reducePerform(s, { type: "found" }, { now: 1000 }));
    s = ok(reducePerform(s, { type: "pass" }, { now: 2000 }));
    s = ok(reducePerform(s, { type: "found" }, { now: 45400 }));
    expect(s.turns[0]).toMatchObject({ found: ["w0", "w2"], passed: ["w1"] });
    // Après la tolérance, l'appui termine le tour sans compter.
    s = ok(reducePerform(s, { type: "found" }, { now: 46000 }));
    expect(s.phase).toBe("summary");
    expect(s.turns[0].found).toHaveLength(2);
  });
  it("la pause fige le chrono", () => {
    let s: PerformState = createPerformState({ players: players.slice(0, 3), deck, variant: "describe", turnSeconds: 45 });
    s = ok(reducePerform(s, { type: "begin" }, { now: 0 }));
    s = ok(reducePerform(s, { type: "pause" }, { now: 10000 }));
    expect(reducePerform(s, { type: "found" }, { now: 11000 }).ok).toBe(false);
    s = ok(reducePerform(s, { type: "resume" }, { now: 100000 }));
    expect(s.deadline).toBe(135000);
  });
  it("le meilleur de la manche obtient le maximum", () => {
    let s: PerformState = createPerformState({ players: players.slice(0, 2), deck, variant: "describe", turnSeconds: 45 });
    s = ok(reducePerform(s, { type: "begin" }, { now: 0 }));
    s = ok(reducePerform(s, { type: "found" }, { now: 1 }));
    s = ok(reducePerform(s, { type: "found" }, { now: 2 }));
    s = ok(reducePerform(s, { type: "timeout" }, { now: 45000 }));
    s = ok(reducePerform(s, { type: "next" }, { now: 0 }));
    s = ok(reducePerform(s, { type: "begin" }, { now: 0 }));
    s = ok(reducePerform(s, { type: "found" }, { now: 1 }));
    s = ok(reducePerform(s, { type: "timeout" }, { now: 45000 }));
    s = ok(reducePerform(s, { type: "next" }, { now: 0 }));
    expect(s.phase).toBe("finished");
    expect(performScores(s)).toEqual({ ana: 2, bob: 1 });
    expect(performMaxScores(s)).toEqual({ ana: 2, bob: 2 });
  });
  it("la variante mime n'utilise que des cartes mimables", () => {
    const round = createFaisLeDevinerRound({ players, seed: 3, variant: "mime", turnSeconds: 45 })!;
    const mimable = new Set(STARTER_PERFORM_PACK.items.filter((c) => c.mimable).map((c) => c.id));
    round.deck.forEach((c) => expect(mimable.has(c.id)).toBe(true));
  });
});

describe("L'Imposteur", () => {
  const make = (variant: "blank" | "close" = "blank"): DeduceState =>
    createDeduceState({ players, contentId: "p", word: "Plage", closeWord: "Piscine", variant, impostorIndex: 2, firstSpeakerIndex: 0 });
  it("chaque joueur ne voit que son propre rôle", () => {
    const s = make();
    expect(roleOf(s, "ana")).toEqual({ impostor: false, word: "Plage" });
    expect(roleOf(s, "chloe")).toEqual({ impostor: true, word: null });
    // Variante « mot proche » : l'imposteur ignore qu'il l'est.
    expect(roleOf(make("close"), "chloe")).toEqual({ impostor: false, word: "Piscine" });
  });
  function playToVerdict(accused: string): DeduceState {
    let s = make();
    for (let i = 0; i < players.length; i++) {
      s = ok(reduceDeduce(s, { type: "show_role" }, { now: 0 }));
      s = ok(reduceDeduce(s, { type: "hide_role" }, { now: 0 }));
    }
    expect(s.phase).toBe("clues");
    s = ok(reduceDeduce(s, { type: "start_vote" }, { now: 0 }));
    return ok(reduceDeduce(s, { type: "accuse", playerId: accused }, { now: 0 }));
  }
  it("imposteur non démasqué : 100 pour lui seul", () => {
    const s = ok(reduceDeduce(playToVerdict("ana"), { type: "finish" }, { now: 0 }));
    expect(deduceScores(s)).toEqual({ ana: 0, bob: 0, chloe: 100, dan: 0 });
  });
  it("démasqué : 100 pour les autres, 50 pour l'imposteur s'il devine le mot", () => {
    const v = playToVerdict("chloe");
    expect(reduceDeduce(v, { type: "finish" }, { now: 0 }).ok).toBe(false);
    const s = ok(reduceDeduce(v, { type: "last_chance", guessed: true }, { now: 0 }));
    expect(deduceScores(s)).toEqual({ ana: 100, bob: 100, chloe: 50, dan: 100 });
  });
});
