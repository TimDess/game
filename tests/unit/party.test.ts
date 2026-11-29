import { describe, expect, it } from "vitest";
import { STARTER_ESTIMATE_PACK, STARTER_STATEMENT_PACK } from "@/content";
import { estimatePackSchema, statementPackSchema } from "@/content/schema";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createTableState, reduceTable } from "@/engine/mechanics/answer/table";
import { createEstimateState, estimateResults, reduceEstimate, type EstimateState } from "@/engine/mechanics/estimate/reducer";
import { compatibleGames, pickNextGame, type MixCandidate } from "@/engine/mix/compose";
import { buildTeams, collectiveScore, createParty, normalize, reduceParty, teamTotals, type PartyAction, type PartyState } from "@/games/party";
import type { RoundAction } from "@/games/rounds";

const players: Player[] = [
  { id: "lea", name: "Léa", avatar: { shape: "round", color: "apricot" }, ageBand: "26-40" },
  { id: "jo", name: "Mamie Jo", avatar: { shape: "square", color: "sage" }, ageBand: "71+" },
  { id: "hugo", name: "Hugo", avatar: { shape: "arch", color: "rose" }, ageBand: "11-14" },
];
const ctx = { now: 1000 };

describe("contenus des nouveaux jeux", () => {
  it("les packs Info ou intox et Juste chiffre sont valides", () => {
    expect(() => statementPackSchema.parse(STARTER_STATEMENT_PACK)).not.toThrow();
    expect(() => estimatePackSchema.parse(STARTER_ESTIMATE_PACK)).not.toThrow();
    expect(STARTER_STATEMENT_PACK.items.some((i) => i.isTrue)).toBe(true);
    expect(STARTER_STATEMENT_PACK.items.some((i) => !i.isTrue)).toBe(true);
  });
});

describe("Info ou intox (animateur)", () => {
  const item = { id: "x", statement: "Une pieuvre a trois cœurs.", isTrue: true, explanation: "Info !" };
  it("révèle puis attribue 100 points à ceux qui avaient vu juste", () => {
    let s = createTableState(players, [item, { ...item, id: "y" }]);
    expect(reduceTable(s, { type: "validate", correctPlayerIds: [] }, ctx).ok).toBe(false);
    s = (reduceTable(s, { type: "reveal" }, ctx) as { ok: true; state: typeof s }).state;
    s = (reduceTable(s, { type: "validate", correctPlayerIds: ["lea", "jo", "jo"] }, ctx) as { ok: true; state: typeof s }).state;
    expect(s.scores).toEqual({ lea: 100, jo: 100, hugo: 0 });
    expect(s.phase).toBe("statement");
    expect(s.index).toBe(1);
  });
  it("refuse un joueur inconnu", () => {
    let s = createTableState(players, [item]);
    s = (reduceTable(s, { type: "reveal" }, ctx) as { ok: true; state: typeof s }).state;
    expect(reduceTable(s, { type: "validate", correctPlayerIds: ["intrus"] }, ctx)).toEqual({ ok: false, error: "unknown_player" });
  });
});

describe("Juste chiffre", () => {
  const q = { id: "q", prompt: "Hauteur ?", answer: 330, unit: "m", min: 0, max: 1000, decimals: 0 };
  const play = (guesses: number[]): EstimateState => {
    let s = createEstimateState(players, q);
    for (const g of guesses) {
      s = (reduceEstimate(s, { type: "begin_turn" }, ctx) as { ok: true; state: EstimateState }).state;
      s = (reduceEstimate(s, { type: "submit", value: g }, ctx) as { ok: true; state: EstimateState }).state;
    }
    return s;
  };
  it("classe par proximité : 100 au plus proche, 50 au deuxième", () => {
    const s = play([300, 500, 340]);
    expect(s.phase).toBe("reveal");
    expect(estimateResults(s).map((r) => [r.playerId, r.points])).toEqual([["hugo", 100], ["lea", 50], ["jo", 0]]);
  });
  it("les ex æquo partagent le rang", () => {
    const s = play([320, 340, 900]);
    const res = estimateResults(s);
    expect(res.filter((r) => r.rank === 1).map((r) => r.points)).toEqual([100, 100]);
    expect(res.find((r) => r.playerId === "hugo")?.rank).toBe(3);
  });
  it("refuse une valeur hors bornes et arrondit selon les décimales", () => {
    let s = createEstimateState(players, q);
    s = (reduceEstimate(s, { type: "begin_turn" }, ctx) as { ok: true; state: EstimateState }).state;
    expect(reduceEstimate(s, { type: "submit", value: 5000 }, ctx)).toEqual({ ok: false, error: "out_of_range" });
    s = (reduceEstimate(s, { type: "submit", value: 329.6 }, ctx) as { ok: true; state: EstimateState }).state;
    expect(s.guesses.lea).toBe(330);
  });
  it("fait tourner l'ordre de passage", () => {
    expect(createEstimateState(players, q, 1).order).toEqual(["jo", "hugo", "lea"]);
  });
});

describe("compositeur du Mix", () => {
  const c = (id: MixCandidate["id"], family: string, min = 2): MixCandidate => ({ id, family, players: { min, max: 20 }, supports: { shared: true, local: false, remote: false } });
  it("n'enchaîne jamais deux fois le même jeu", () => {
    const candidates = [c("quiz", "savoir"), c("info-intox", "savoir"), c("juste-chiffre", "savoir")];
    const rng = createRng(4);
    const history: MixCandidate["id"][] = [];
    for (let i = 0; i < 30; i++) {
      const next = pickNextGame(candidates, history, rng)!;
      if (history.length) expect(next).not.toBe(history[history.length - 1]);
      history.push(next);
    }
    // Répartition équilibrée : chaque jeu revient 10 fois sur 30.
    expect(new Set(history).size).toBe(3);
    for (const id of ["quiz", "info-intox", "juste-chiffre"]) expect(history.filter((h) => h === id)).toHaveLength(10);
  });
  it("écarte les jeux incompatibles avec le nombre de joueurs", () => {
    expect(compatibleGames([c("quiz", "savoir", 4)], 3, "shared")).toHaveLength(0);
  });
});

describe("partie complète", () => {
  it("normalise chaque manche sur 100", () => {
    expect(normalize({ a: 100, b: 0 }, { a: 200, b: 200 })).toEqual({ a: 50, b: 0 });
  });

  /** Joue la manche en cours jusqu'au bout, en donnant toujours la première réponse. */
  function finishRound(state: PartyState): PartyState {
    let s = state;
    const step = (action: RoundAction) => {
      const r = reduceParty(s, { type: "round", action } as PartyAction, ctx);
      if (!r.ok) throw new Error(r.error);
      s = r.state;
    };
    s = (reduceParty(s, { type: "begin_round" }, ctx) as { ok: true; state: PartyState }).state;
    let guard = 0;
    while (s.phase === "playing" && guard++ < 200) {
      const round = s.round!;
      if (round.gameId === "quiz") {
        const ph = round.state.phase;
        step({ gameId: "quiz", action: ph === "handoff" ? { type: "begin_turn" } : ph === "question" ? { type: "answer", choice: 0 } : { type: "next" } });
      } else if (round.gameId === "info-intox") {
        step({ gameId: "info-intox", action: round.state.phase === "statement" ? { type: "reveal" } : { type: "validate", correctPlayerIds: ["lea"] } });
      } else if (round.gameId === "juste-chiffre") {
        const ph = round.state.phase;
        step({ gameId: "juste-chiffre", action: ph === "handoff" ? { type: "begin_turn" } : ph === "input" ? { type: "submit", value: round.state.question.min } : { type: "finish" } });
      } else if (round.gameId === "qui-suis-je") {
        const st = round.state;
        const guesser = st.players.find((p) => p.id !== st.readers[st.index])!.id;
        step({ gameId: "qui-suis-je", action: st.phase === "handoff" ? { type: "begin" } : st.phase === "reading" ? { type: "found", playerId: guesser } : { type: "next" } });
      } else if (round.gameId === "fais-le-deviner") {
        const ph = round.state.phase;
        step({ gameId: "fais-le-deviner", action: ph === "handoff" ? { type: "begin" } : ph === "active" ? { type: "found" } : { type: "next" } });
      } else if (round.gameId === "chronologie") {
        const st = round.state;
        const n = st.turns[st.turnIndex].set.events.length;
        step({ gameId: "chronologie", action: st.phase === "handoff" ? { type: "begin_turn" } : st.phase === "ordering" ? { type: "submit", order: Array.from({ length: n }, (_, i) => i) } : { type: "next" } });
      } else if (round.gameId === "reconnais-le-son" || round.gameId === "blind-test") {
        const st = round.state;
        step({ gameId: round.gameId, action: st.phase === "prompt" ? { type: "reveal" } : { type: "validate", correctPlayerIds: [] } } as RoundAction);
      } else if (round.gameId === "la-majorite") {
        const st = round.state;
        step({ gameId: "la-majorite", action: st.phase === "question" ? { type: "record", votes: Object.fromEntries(st.players.map((p) => [p.id, 0])) } : { type: "next" } });
      } else {
        const st = round.state;
        const action =
          st.phase === "roles" ? { type: st.roleVisible ? "hide_role" : "show_role" } : st.phase === "clues" ? { type: "start_vote" } : st.phase === "vote" ? { type: "accuse", playerId: st.impostorId } : { type: "last_chance", guessed: false };
        step({ gameId: "imposteur", action } as RoundAction);
      }
    }
    return s;
  }

  it("enchaîne 6 manches variées en format standard, sans répéter un contenu", () => {
    let s = createParty({ players, settings: { mode: "mix", format: "standard", difficulty: 3, timerSeconds: null }, seed: 2024 });
    const games: string[] = [];
    while (s.phase !== "finished") {
      games.push(s.round!.gameId);
      s = finishRound(s);
      if (s.phase === "intermission") s = (reduceParty(s, { type: "next_round" }, ctx) as { ok: true; state: PartyState }).state;
    }
    expect(s.history).toHaveLength(6);
    expect(new Set(games).size).toBeGreaterThanOrEqual(4);
    for (let i = 1; i < games.length; i++) expect(games[i]).not.toBe(games[i - 1]);
    expect(new Set(s.usedIds).size).toBe(s.usedIds.length);
    // Chaque manche rapporte au plus 100 points par joueur.
    Object.values(s.totals).forEach((t) => expect(t).toBeLessThanOrEqual(600));
  });

  it("à 4 joueurs, une soirée Mix fait tourner les 9 jeux tirables (le blind test DJ n'est jamais tiré)", () => {
    const four: Player[] = [...players, { id: "dan", name: "Dan", avatar: { shape: "tile", color: "sky" }, ageBand: "41-55" }];
    let s = createParty({ players: four, settings: { mode: "mix", format: "evening", difficulty: 4, timerSeconds: 20 }, seed: 99 });
    const games: string[] = [];
    while (s.phase !== "finished") {
      games.push(s.round!.gameId);
      s = finishRound(s);
      if (s.phase === "intermission") s = (reduceParty(s, { type: "next_round" }, ctx) as { ok: true; state: PartyState }).state;
    }
    expect(s.history).toHaveLength(10);
    expect(new Set(games).size).toBe(9);
    expect(games).not.toContain("blind-test");
    for (let i = 1; i < games.length; i++) expect(games[i]).not.toBe(games[i - 1]);
  });

  it("à 3 joueurs, l'Imposteur (4 minimum) n'est jamais tiré", () => {
    let s = createParty({ players, settings: { mode: "mix", format: "evening", difficulty: 3, timerSeconds: null }, seed: 5 });
    while (s.phase !== "finished") {
      expect(s.round!.gameId).not.toBe("imposteur");
      s = finishRound(s);
      if (s.phase === "intermission") s = (reduceParty(s, { type: "next_round" }, ctx) as { ok: true; state: PartyState }).state;
    }
  });

  it("une partie à la carte ne joue qu'un seul jeu", () => {
    let s = createParty({ players, settings: { mode: "juste-chiffre", format: "quick", difficulty: 2, timerSeconds: null }, seed: 7 });
    while (s.phase !== "finished") {
      expect(s.round!.gameId).toBe("juste-chiffre");
      s = finishRound(s);
      if (s.phase === "intermission") s = (reduceParty(s, { type: "next_round" }, ctx) as { ok: true; state: PartyState }).state;
    }
    expect(s.history).toHaveLength(3);
  });

  it("on peut terminer proprement à tout moment, et changer le niveau seulement entre les manches", () => {
    let s = createParty({ players, settings: { mode: "mix", format: "free", difficulty: 3, timerSeconds: null }, seed: 1 });
    s = (reduceParty(s, { type: "begin_round" }, ctx) as { ok: true; state: PartyState }).state;
    expect(reduceParty(s, { type: "update_settings", settings: { difficulty: 5 } }, ctx)).toEqual({ ok: false, error: "round_in_progress" });
    const ended = reduceParty(s, { type: "end_party" }, ctx);
    expect(ended.ok && ended.state.phase).toBe("finished");
  });
});

describe("équipes et coopératif", () => {
  const family: Player[] = [
    { id: "kid", name: "Kid", avatar: { shape: "round", color: "apricot" }, ageBand: "6-10" },
    { id: "ado", name: "Ado", avatar: { shape: "round", color: "sage" }, ageBand: "15-17" },
    { id: "papa", name: "Papa", avatar: { shape: "round", color: "rose" }, ageBand: "41-55" },
    { id: "mamie", name: "Mamie", avatar: { shape: "round", color: "sky" }, ageBand: "71+" },
  ];
  it("équilibre les équipes entre générations (le plus jeune et le plus âgé ensemble)", () => {
    const teams = buildTeams(family);
    expect(teams).toHaveLength(2);
    expect(teams[0].memberIds).toEqual(["kid", "mamie"]);
    expect(teams[1].memberIds).toEqual(["ado", "papa"]);
  });
  it("pas d'équipes à moins de 4 joueurs, 3 équipes à partir de 9", () => {
    expect(buildTeams(family.slice(0, 3))).toEqual([]);
    const nine = Array.from({ length: 9 }, (_, i) => ({ ...family[0], id: `p${i}` }));
    expect(buildTeams(nine)).toHaveLength(3);
  });
  it("score d'équipe = moyenne de ses membres, score collectif = moyenne de tous", () => {
    const teams = buildTeams(family);
    const history = [{ gameId: "quiz" as const, raw: {}, max: {}, normalized: { kid: 100, mamie: 0, ado: 50, papa: 50 } }];
    expect(teamTotals({ teams, history })).toEqual({ t1: 50, t2: 50 });
    expect(collectiveScore({ players: family, history })).toEqual({ score: 50, max: 100, perRound: [50] });
  });
  it("les équipes sont créées seulement en mode équipes", () => {
    const solo = createParty({ players: family, settings: { mode: "quiz", format: "quick", difficulty: 2, timerSeconds: null }, seed: 1 });
    const teams = createParty({ players: family, settings: { mode: "quiz", format: "quick", difficulty: 2, timerSeconds: null, participation: "teams" }, seed: 1 });
    expect(solo.teams).toEqual([]);
    expect(teams.teams).toHaveLength(2);
  });
});
