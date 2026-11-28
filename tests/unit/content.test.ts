import { describe, expect, it } from "vitest";
import starterQuiz from "@/content/packs/starter-quiz.json";
import { allQuizItems, STARTER_QUIZ_PACK } from "@/content";
import { quizItemSchema, quizPackSchema } from "@/content/schema";
import { selectDeck, targetDifficultyFor } from "@/content/select";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createQuizRound } from "@/games/quiz/setup";

const player = (id: string, ageBand?: Player["ageBand"]): Player => ({ id, name: id, avatar: { shape: "round", color: "sage" }, ageBand });

describe("pack de démarrage", () => {
  it("respecte le schéma (sources, options, réponses)", () => {
    expect(() => quizPackSchema.parse(starterQuiz)).not.toThrow();
    expect(STARTER_QUIZ_PACK.items.length).toBeGreaterThanOrEqual(30);
  });
  it("n'a pas d'identifiants ni d'énoncés en double", () => {
    const ids = STARTER_QUIZ_PACK.items.map((i) => i.id);
    const prompts = STARTER_QUIZ_PACK.items.map((i) => i.prompt);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(prompts).size).toBe(prompts.length);
  });
  it("refuse une question sans source", () => {
    const { sources: _omit, ...withoutSource } = STARTER_QUIZ_PACK.items[0];
    void _omit;
    expect(quizItemSchema.safeParse(withoutSource).success).toBe(false);
  });
  it("refuse une bonne réponse hors des options", () => {
    expect(quizItemSchema.safeParse({ ...STARTER_QUIZ_PACK.items[0], answerIndex: 7 }).success).toBe(false);
  });
});

describe("composition de la pioche", () => {
  it("respecte l'âge du joueur qui répond", () => {
    const kid = player("kid", "6-10");
    const grandma = player("jo", "71+");
    const turnPlayers = [kid, grandma, kid, grandma, kid, grandma];
    const deck = selectDeck(allQuizItems(), { turnPlayers, players: [kid, grandma], rng: createRng(1), difficulty: 3 });
    deck.forEach((item, i) => {
      if (turnPlayers[i].id === "kid") expect(item.minAge).toBeLessThanOrEqual(6);
    });
  });
  it("ne répète jamais une question dans une manche", () => {
    const ps = [player("a", "26-40"), player("b", "41-55"), player("c", "18-25")];
    const deck = selectDeck(allQuizItems(), { turnPlayers: [...ps, ...ps, ...ps], players: ps, rng: createRng(5), difficulty: 3 });
    expect(new Set(deck.map((d) => d.id)).size).toBe(deck.length);
    expect(deck).toHaveLength(9);
  });
  it("évite les questions vues récemment quand c'est possible", () => {
    const ps = [player("a", "26-40"), player("b", "26-40")];
    const all = allQuizItems();
    const recent = new Set(all.slice(0, all.length - 4).map((i) => i.id));
    const deck = selectDeck(all, { turnPlayers: ps.concat(ps), players: ps, rng: createRng(2), recentIds: recent, difficulty: 3 });
    deck.forEach((item) => expect(recent.has(item.id)).toBe(false));
  });
  it("évite deux catégories identiques à la suite quand c'est possible", () => {
    const ps = [player("a", "26-40"), player("b", "26-40")];
    const deck = selectDeck(allQuizItems(), { turnPlayers: [...ps, ...ps, ...ps, ...ps], players: ps, rng: createRng(11), difficulty: 3 });
    for (let i = 1; i < deck.length; i++) expect(deck[i].category).not.toBe(deck[i - 1].category);
  });
});

describe("niveau de difficulté", () => {
  const adults = [player("a", "26-40"), player("b", "41-55")];
  const avg = (level: 1 | 5) => {
    const deck = selectDeck(allQuizItems(), { turnPlayers: [...adults, ...adults, ...adults], players: adults, rng: createRng(9), difficulty: level });
    return deck.reduce((sum, i) => sum + i.difficulty, 0) / deck.length;
  };
  it("le niveau Expert donne des questions nettement plus dures que Très facile", () => {
    expect(avg(5)).toBeGreaterThanOrEqual(avg(1) + 2);
  });
  it("vise un cran plus bas pour les 10 ans et moins", () => {
    expect(targetDifficultyFor(player("kid", "6-10"), 4)).toBe(3);
    expect(targetDifficultyFor(player("ado", "15-17"), 4)).toBe(4);
    expect(targetDifficultyFor(player("kid", "6-10"), 1)).toBe(1);
  });
  it("la bibliothèque propose des contenus à chaque niveau", () => {
    for (const level of [1, 2, 3, 4, 5]) expect(allQuizItems().some((i) => i.difficulty === level)).toBe(true);
  });
});

describe("manche de quiz", () => {
  it("fait tourner les joueurs et est reproductible", () => {
    const ps = [player("a"), player("b"), player("c")];
    const r1 = createQuizRound({ players: ps, questionsPerPlayer: 2, timerSeconds: 20, seed: 123 });
    const r2 = createQuizRound({ players: ps, questionsPerPlayer: 2, timerSeconds: 20, seed: 123 });
    expect(r1.turns.map((t) => t.playerId)).toEqual(["a", "b", "c", "a", "b", "c"]);
    expect(r1.turns.map((t) => t.question.id)).toEqual(r2.turns.map((t) => t.question.id));
  });
});
