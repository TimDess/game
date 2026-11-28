import { describe, expect, it } from "vitest";
import {
  allChronoSets,
  allEstimateItems,
  allImpostorPairs,
  allPerformCards,
  allPollItems,
  allQuizItems,
  allRevealItems,
  allStatementItems,
} from "@/content";
import { chronoSetSchema } from "@/content/schema";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createOrderState, orderMaxScores, orderPoints, presentOrder, reduceOrder, type OrderState } from "@/engine/mechanics/order/reducer";
import { createPollState, pollMaxScores, pollOutcome, reducePoll, type PollState } from "@/engine/mechanics/poll/reducer";
import { checkImport } from "@/features/library/contentView";
import { createChronologieRound } from "@/games/chronologie/setup";
import { createLaMajoriteRound } from "@/games/la-majorite/setup";
import { createRound } from "@/games/rounds";

const players: Player[] = [
  { id: "lou", name: "Lou", avatar: { shape: "round", color: "apricot" }, ageBand: "6-10" },
  { id: "max", name: "Max", avatar: { shape: "square", color: "sage" }, ageBand: "26-40" },
  { id: "jo", name: "Jo", avatar: { shape: "arch", color: "rose" }, ageBand: "71+" },
];
const ok = <S,>(r: { ok: true; state: S } | { ok: false; error: string }): S => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};
const ctx = { now: 0 };

describe("objectifs de la bibliothèque (Phase 3)", () => {
  it("atteint les volumes visés pour chaque jeu", () => {
    expect(allQuizItems().length).toBeGreaterThanOrEqual(120);
    expect(allStatementItems().length).toBeGreaterThanOrEqual(50);
    expect(allEstimateItems().length).toBeGreaterThanOrEqual(50);
    expect(allRevealItems().length).toBeGreaterThanOrEqual(60);
    expect(allPerformCards().length).toBeGreaterThanOrEqual(100);
    expect(allImpostorPairs().length).toBeGreaterThanOrEqual(80);
    expect(allChronoSets().length).toBeGreaterThanOrEqual(40);
    expect(allPollItems().length).toBeGreaterThanOrEqual(50);
  });
  it("couvre chaque décennie de 1960 à 2020 dans plusieurs jeux", () => {
    const all = [...allQuizItems(), ...allStatementItems(), ...allEstimateItems(), ...allRevealItems(), ...allChronoSets()];
    for (const decade of ["1960s", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s"]) {
      expect(all.filter((i) => i.decades?.includes(decade as never)).length).toBeGreaterThanOrEqual(12);
    }
  });
  it("n'a aucun identifiant en double, tous jeux confondus", () => {
    const ids = [allQuizItems(), allStatementItems(), allEstimateItems(), allRevealItems(), allPerformCards(), allImpostorPairs(), allChronoSets(), allPollItems()].flat().map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("Chronologie · mécanique order", () => {
  const set = {
    id: "s",
    prompt: "Du plus ancien au plus récent",
    events: [
      { label: "A", year: 1900 },
      { label: "B", year: 1950 },
      { label: "C", year: 2000 },
      { label: "D", year: 2020 },
    ],
    presented: [2, 0, 3, 1],
  };
  const start = (): OrderState => createOrderState(players, [{ playerId: "lou", set }, { playerId: "max", set }]);

  it("donne une part des 100 points par événement bien placé", () => {
    expect(orderPoints([0, 1, 2, 3])).toBe(100);
    expect(orderPoints([1, 0, 2, 3])).toBe(50);
    expect(orderPoints([3, 2, 1, 0])).toBe(0);
  });
  it("enchaîne passage, rangement et révélation pour chaque joueur", () => {
    let s = start();
    expect(reduceOrder(s, { type: "submit", order: [0, 1, 2, 3] }, ctx).ok).toBe(false);
    s = ok(reduceOrder(s, { type: "begin_turn" }, ctx));
    s = ok(reduceOrder(s, { type: "submit", order: [0, 1, 3, 2] }, ctx));
    expect(s.phase).toBe("reveal");
    expect(s.scores.lou).toBe(50);
    s = ok(reduceOrder(s, { type: "next" }, ctx));
    expect(s.phase).toBe("handoff");
    s = ok(reduceOrder(s, { type: "begin_turn" }, ctx));
    s = ok(reduceOrder(s, { type: "submit", order: [0, 1, 2, 3] }, ctx));
    s = ok(reduceOrder(s, { type: "next" }, ctx));
    expect(s.phase).toBe("finished");
    expect(s.scores).toEqual({ lou: 50, max: 100, jo: 0 });
    expect(orderMaxScores(s)).toEqual({ lou: 100, max: 100, jo: 0 });
  });
  it("refuse un ordre incomplet ou avec doublons", () => {
    const s = ok(reduceOrder(start(), { type: "begin_turn" }, ctx));
    expect(reduceOrder(s, { type: "submit", order: [0, 1, 2] }, ctx).ok).toBe(false);
    expect(reduceOrder(s, { type: "submit", order: [0, 0, 1, 2] }, ctx).ok).toBe(false);
    expect(reduceOrder(s, { type: "submit", order: [0, 1, 2, 9] }, ctx).ok).toBe(false);
  });
  it("ne présente jamais une série déjà rangée", () => {
    for (let seed = 0; seed < 200; seed++) {
      const order = presentOrder(4, createRng(seed));
      expect(order.some((v, i) => v !== i)).toBe(true);
      expect(order.slice().sort()).toEqual([0, 1, 2, 3]);
    }
  });
  it("refuse une série dont les années ne sont pas strictement croissantes", () => {
    const item = allChronoSets()[0];
    const bad = { ...item, events: [item.events[1], item.events[0], ...item.events.slice(2)] };
    expect(chronoSetSchema.safeParse(bad).success).toBe(false);
    expect(chronoSetSchema.safeParse({ ...item, events: [item.events[0], item.events[0], item.events[1]] }).success).toBe(false);
  });
  it("prépare une série par joueur, adaptée à l'âge de chacun", () => {
    const s = createChronologieRound({ players, setsPerPlayer: 1, seed: 7, difficulty: 3 })!;
    expect(s.turns.map((t) => t.playerId)).toEqual(["lou", "max", "jo"]);
    const byId = new Map(allChronoSets().map((c) => [c.id, c]));
    expect(byId.get(s.turns[0].set.id)!.minAge).toBeLessThanOrEqual(6);
    expect(new Set(s.turns.map((t) => t.set.id)).size).toBe(3);
  });
});

describe("La majorité · mécanique poll", () => {
  const q = { id: "q", prompt: "Plage ou montagne ?", options: ["Plage", "Montagne"] };
  const start = (): PollState => createPollState(players, [q, q]);

  it("calcule la majorité : seule en tête et au moins 2 voix", () => {
    expect(pollOutcome({ a: 0, b: 0, c: 1 }, 2).majority).toBe(0);
    expect(pollOutcome({ a: 0, b: 1 }, 2).majority).toBeNull();
    expect(pollOutcome({ a: 0, b: 1, c: 2 }, 3).majority).toBeNull();
    expect(pollOutcome({ a: 0, b: 0, c: 1, d: 1 }, 2).majority).toBeNull();
    expect(pollOutcome({ a: 2, b: 2, c: 1, d: 0, e: 2 }, 4).counts).toEqual([1, 1, 3, 0]);
  });
  it("donne 100 points à ceux qui ont suivi la majorité", () => {
    let s = ok(reducePoll(start(), { type: "record", votes: { lou: 1, max: 1, jo: 0 } }, ctx));
    expect(s.phase).toBe("reveal");
    expect(s.scores).toEqual({ lou: 100, max: 100, jo: 0 });
    s = ok(reducePoll(s, { type: "next" }, ctx));
    s = ok(reducePoll(s, { type: "record", votes: { lou: 0, max: 0, jo: 0 } }, ctx));
    s = ok(reducePoll(s, { type: "next" }, ctx));
    expect(s.phase).toBe("finished");
    expect(s.scores).toEqual({ lou: 200, max: 200, jo: 100 });
    expect(pollMaxScores(s)).toEqual({ lou: 200, max: 200, jo: 200 });
  });
  it("exige un choix valide pour chaque joueur, et seulement eux", () => {
    expect(reducePoll(start(), { type: "record", votes: { lou: 0, max: 1 } }, ctx).ok).toBe(false);
    expect(reducePoll(start(), { type: "record", votes: { lou: 0, max: 1, jo: 5 } }, ctx).ok).toBe(false);
    expect(reducePoll(start(), { type: "record", votes: { lou: 0, max: 1, intrus: 0 } }, ctx).ok).toBe(false);
    expect(reducePoll(start(), { type: "next" }, ctx).ok).toBe(false);
  });
  it("prépare des questions compatibles avec le plus jeune joueur", () => {
    const s = createLaMajoriteRound({ players, questions: 3, seed: 3, difficulty: 3 })!;
    expect(s.questions).toHaveLength(3);
    const byId = new Map(allPollItems().map((c) => [c.id, c]));
    s.questions.forEach((x) => expect(byId.get(x.id)!.minAge).toBeLessThanOrEqual(6));
  });
});

describe("intégration aux manches", () => {
  it("crée des manches Chronologie et La majorité, en Mix comme à la carte", () => {
    const base = { players, seed: 11, difficulty: 3 as const, timerSeconds: null, roundIndex: 0, recentIds: new Set<string>() };
    expect(createRound("chronologie", { ...base, size: "mix" })?.gameId).toBe("chronologie");
    const carte = createRound("chronologie", { ...base, size: "carte" });
    expect(carte?.gameId === "chronologie" && carte.state.turns.length).toBe(6);
    const poll = createRound("la-majorite", { ...base, size: "carte" });
    expect(poll?.gameId === "la-majorite" && poll.state.questions.length).toBe(5);
  });
  it("la vérification d'import reconnaît les deux nouveaux formats", () => {
    const chrono = checkImport(JSON.stringify({ id: "p", title: "t", version: 1, status: "draft", items: [{ ...allChronoSets()[0], id: "chr-nouveau" }] }));
    expect(chrono).toMatchObject({ ok: true, game: "chronologie", count: 1, duplicates: [] });
    const poll = checkImport(JSON.stringify({ id: "p", title: "t", version: 1, status: "draft", items: [allPollItems()[0]] }));
    expect(poll).toMatchObject({ ok: true, game: "la-majorite", duplicates: [allPollItems()[0].id] });
  });
});
