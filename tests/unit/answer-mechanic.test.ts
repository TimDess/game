import { describe, expect, it } from "vitest";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import {
  createAnswerState,
  LATE_GRACE_MS,
  POINTS_CORRECT,
  prepareQuestion,
  reduceAnswer,
  remainingMs,
  type AnswerAction,
  type AnswerState,
} from "@/engine/mechanics/answer/reducer";
import { computeQuizAwards } from "@/engine/scoring/awards";
import { rankPlayers, winners } from "@/engine/scoring/ranking";

const players: Player[] = [
  { id: "lea", name: "Léa", avatar: { shape: "round", color: "apricot" } },
  { id: "jo", name: "Mamie Jo", avatar: { shape: "square", color: "sage" } },
];

const question = (id: string) => ({ id, prompt: `Question ${id} ?`, options: ["A", "B", "C", "D"], correctIndex: 2, category: "science" });

function makeState(timerSeconds: number | null = 20): AnswerState {
  return createAnswerState({
    players,
    turns: [
      { playerId: "lea", question: question("q1") },
      { playerId: "jo", question: question("q2") },
    ],
    settings: { timerSeconds },
  });
}

function apply(state: AnswerState, action: AnswerAction, now: number): AnswerState {
  const r = reduceAnswer(state, action, { now });
  if (!r.ok) throw new Error(`action refusée : ${action.type} (${r.error})`);
  return r.state;
}

describe("préparation des questions", () => {
  it("mélange les options en gardant la bonne réponse", () => {
    const prepared = prepareQuestion(
      { id: "x", prompt: "?", options: ["Mercure", "Vénus", "Mars", "Terre"], answerIndex: 0, kind: "single", category: "science" },
      createRng(3),
    );
    expect(prepared.options[prepared.correctIndex]).toBe("Mercure");
    expect(prepared.options.slice().sort()).toEqual(["Mars", "Mercure", "Terre", "Vénus"]);
  });
  it("trie les réponses chiffrées par ordre croissant", () => {
    const prepared = prepareQuestion(
      { id: "x", prompt: "?", options: ["12", "9", "11", "10"], answerIndex: 2, kind: "single", category: "sport" },
      createRng(4),
    );
    expect(prepared.options).toEqual(["9", "10", "11", "12"]);
    expect(prepared.options[prepared.correctIndex]).toBe("11");
  });
  it("ne mélange jamais un vrai/faux", () => {
    const prepared = prepareQuestion(
      { id: "x", prompt: "?", options: ["Vrai", "Faux"], answerIndex: 1, kind: "truefalse", category: "science" },
      createRng(99),
    );
    expect(prepared.options).toEqual(["Vrai", "Faux"]);
    expect(prepared.correctIndex).toBe(1);
  });
});

describe("déroulé d'une manche", () => {
  it("enchaîne intro → passage → question → révélation → fin", () => {
    let s = makeState();
    expect(s.phase).toBe("intro");
    s = apply(s, { type: "start" }, 0);
    expect(s.phase).toBe("handoff");
    s = apply(s, { type: "begin_turn" }, 1000);
    expect(s.phase).toBe("question");
    expect(s.deadline).toBe(21000);
    s = apply(s, { type: "answer", choice: 2 }, 4000);
    expect(s.phase).toBe("reveal");
    expect(s.scores.lea).toBe(POINTS_CORRECT);
    expect(s.results[0]).toMatchObject({ correct: true, elapsedMs: 3000, timedOut: false });
    s = apply(s, { type: "next" }, 5000);
    expect(s.phase).toBe("handoff");
    expect(s.turns[s.turnIndex].playerId).toBe("jo");
    s = apply(s, { type: "begin_turn" }, 6000);
    s = apply(s, { type: "answer", choice: 0 }, 7000);
    expect(s.scores.jo).toBe(0);
    s = apply(s, { type: "next" }, 8000);
    expect(s.phase).toBe("finished");
  });

  it("incrémente la version à chaque transition acceptée", () => {
    const s = apply(makeState(), { type: "start" }, 0);
    expect(s.version).toBe(1);
  });

  it("refuse les transitions incohérentes", () => {
    const s = makeState();
    expect(reduceAnswer(s, { type: "answer", choice: 0 }, { now: 0 })).toEqual({ ok: false, error: "wrong_phase" });
    expect(reduceAnswer(s, { type: "next" }, { now: 0 }).ok).toBe(false);
  });

  it("refuse une réponse hors des options", () => {
    let s = apply(makeState(), { type: "start" }, 0);
    s = apply(s, { type: "begin_turn" }, 0);
    expect(reduceAnswer(s, { type: "answer", choice: 9 }, { now: 10 })).toEqual({ ok: false, error: "invalid_choice" });
  });

  it("empêche de répondre deux fois à la même question", () => {
    let s = apply(makeState(), { type: "start" }, 0);
    s = apply(s, { type: "begin_turn" }, 0);
    s = apply(s, { type: "answer", choice: 2 }, 100);
    expect(reduceAnswer(s, { type: "answer", choice: 2 }, { now: 200 }).ok).toBe(false);
    expect(s.scores.lea).toBe(POINTS_CORRECT);
  });
});

describe("chronomètre", () => {
  it("le temps écoulé donne zéro point", () => {
    let s = apply(makeState(10), { type: "start" }, 0);
    s = apply(s, { type: "begin_turn" }, 0);
    expect(reduceAnswer(s, { type: "timeout" }, { now: 5000 })).toEqual({ ok: false, error: "too_early" });
    s = apply(s, { type: "timeout" }, 10000);
    expect(s.results[0]).toMatchObject({ choice: null, correct: false, timedOut: true });
    expect(s.scores.lea).toBe(0);
  });

  it("accepte une réponse dans la tolérance, refuse au-delà", () => {
    let s = apply(makeState(10), { type: "start" }, 0);
    s = apply(s, { type: "begin_turn" }, 0);
    const inGrace = apply(s, { type: "answer", choice: 2 }, 10000 + LATE_GRACE_MS);
    expect(inGrace.results[0]?.correct).toBe(true);
    const tooLate = apply(s, { type: "answer", choice: 2 }, 10000 + LATE_GRACE_MS + 1);
    expect(tooLate.results[0]).toMatchObject({ correct: false, timedOut: true });
  });

  it("sans chrono, pas de délai ni de temps de réponse", () => {
    let s = apply(makeState(null), { type: "start" }, 0);
    s = apply(s, { type: "begin_turn" }, 0);
    expect(s.deadline).toBeNull();
    expect(reduceAnswer(s, { type: "timeout" }, { now: 999999 }).ok).toBe(false);
    s = apply(s, { type: "answer", choice: 2 }, 999999);
    expect(s.results[0]).toMatchObject({ correct: true, elapsedMs: null });
  });

  it("la pause fige le temps restant et la reprise le restitue", () => {
    let s = apply(makeState(20), { type: "start" }, 0);
    s = apply(s, { type: "begin_turn" }, 0);
    s = apply(s, { type: "pause" }, 5000);
    expect(remainingMs(s, 60000)).toBe(15000);
    expect(reduceAnswer(s, { type: "answer", choice: 2 }, { now: 6000 })).toEqual({ ok: false, error: "paused" });
    s = apply(s, { type: "resume" }, 60000);
    expect(s.deadline).toBe(75000);
    s = apply(s, { type: "answer", choice: 2 }, 62000);
    // 5 s avant la pause + 2 s après : la pause ne compte pas.
    expect(s.results[0]?.elapsedMs).toBe(7000);
  });
});

describe("classement et distinctions", () => {
  it("gère les égalités (rang partagé)", () => {
    const ranking = rankPlayers(
      [...players, { id: "hugo", name: "Hugo", avatar: { shape: "arch", color: "rose" } }],
      { lea: 200, jo: 200, hugo: 100 },
    );
    expect(ranking.map((r) => [r.player.id, r.rank, r.tied])).toEqual([
      ["lea", 1, true],
      ["jo", 1, true],
      ["hugo", 3, false],
    ]);
    expect(winners(ranking)).toHaveLength(2);
  });

  it("attribue des distinctions uniquement sur des faits observés", () => {
    const state = createAnswerState({
      players,
      turns: [
        { playerId: "lea", question: question("q1") },
        { playerId: "jo", question: question("q2") },
        { playerId: "lea", question: question("q3") },
        { playerId: "jo", question: question("q4") },
      ],
      settings: { timerSeconds: 20 },
    });
    let s = apply(state, { type: "start" }, 0);
    const answers = [2, 2, 2, 0];
    const delays = [4000, 1500, 3000, 2000];
    answers.forEach((choice, i) => {
      s = apply(s, { type: "begin_turn" }, i * 100000);
      s = apply(s, { type: "answer", choice }, i * 100000 + delays[i]);
      s = apply(s, { type: "next" }, i * 100000 + 50000);
    });
    const awards = computeQuizAwards(s);
    expect(awards.find((a) => a.id === "flawless")?.playerId).toBe("lea");
    expect(awards.find((a) => a.id === "lightning")).toMatchObject({ playerId: "jo", detail: "Bonne réponse en 1,5 s" });
  });

  it("pas d'éclair sans chrono", () => {
    let s = apply(makeState(null), { type: "start" }, 0);
    s = apply(s, { type: "begin_turn" }, 0);
    s = apply(s, { type: "answer", choice: 2 }, 10);
    expect(computeQuizAwards(s).some((a) => a.id === "lightning")).toBe(false);
  });
});
