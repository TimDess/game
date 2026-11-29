import { describe, expect, it } from "vitest";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createSimultaneous, reduceSimultaneous, type SimultaneousRules, type SimultaneousState } from "@/engine/mechanics/simultaneous";
import { estimatePoints, MULTI_GAME_IDS, MULTI_GAMES } from "@/games/multi/rules";
import { formatRoomCode, generateRoomCode, normalizeRoomCode } from "@/multiplayer/code";
import { MemoryRoomStore } from "@/multiplayer/memoryStore";
import { roomPublicView, type RoomState } from "@/multiplayer/room";
import { actOnRoom, createRoom, peekRoom, readSnapshot } from "@/multiplayer/service";

const players: Player[] = ["ana", "bob", "cleo"].map((id, i) => ({ id, name: id, avatar: { shape: "round", color: (["sage", "rose", "sky"] as const)[i] } }));
const ok = <S,>(r: { ok: true; state: S } | { ok: false; error: string }): S => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

describe("moteur simultané", () => {
  const rules: SimultaneousRules<{ id: string; good: number }, number> = {
    parse: (_i, raw) => (typeof raw === "number" && raw >= 0 && raw < 3 ? raw : null),
    score: (item, subs) => Object.fromEntries(Object.entries(subs).map(([id, v]) => [id, v === item.good ? 100 : 0])),
  };
  const start = (): SimultaneousState<{ id: string; good: number }, number> => createSimultaneous(players, [{ id: "1", good: 1 }, { id: "2", good: 2 }], 20, 1000);

  it("révèle dès que tout le monde a répondu et compte les points", () => {
    let s = start();
    for (const [id, v] of [["ana", 1], ["bob", 0], ["cleo", 1]] as const) s = ok(reduceSimultaneous(rules, s, { type: "submit", playerId: id, value: v }, { now: 2000 }));
    expect(s.phase).toBe("reveal");
    expect(s.scores).toEqual({ ana: 100, bob: 0, cleo: 100 });
    expect(s.points[0]).toEqual({ ana: 100, bob: 0, cleo: 100 });
  });
  it("refuse une deuxième réponse, une réponse invalide et une réponse trop tardive", () => {
    const s = ok(reduceSimultaneous(rules, start(), { type: "submit", playerId: "ana", value: 1 }, { now: 2000 }));
    expect(reduceSimultaneous(rules, s, { type: "submit", playerId: "ana", value: 2 }, { now: 2100 })).toEqual({ ok: false, error: "already_answered" });
    expect(reduceSimultaneous(rules, s, { type: "submit", playerId: "bob", value: 9 }, { now: 2100 })).toEqual({ ok: false, error: "invalid_answer" });
    expect(reduceSimultaneous(rules, start(), { type: "submit", playerId: "bob", value: 1 }, { now: 21600 })).toEqual({ ok: false, error: "too_late" });
  });
  it("la clôture à l'échéance est vérifiée avec l'heure du serveur, une seule fois", () => {
    expect(reduceSimultaneous(rules, start(), { type: "close" }, { now: 20000 })).toEqual({ ok: false, error: "not_yet" });
    const closed = ok(reduceSimultaneous(rules, start(), { type: "close" }, { now: 21000 }));
    expect(closed.phase).toBe("reveal");
    expect(reduceSimultaneous(rules, closed, { type: "close" }, { now: 21001 }).ok).toBe(false);
  });
  it("un joueur parti ne bloque plus la révélation", () => {
    let s = ok(reduceSimultaneous(rules, start(), { type: "submit", playerId: "ana", value: 1 }, { now: 2000 }));
    s = ok(reduceSimultaneous(rules, s, { type: "submit", playerId: "bob", value: 1 }, { now: 2000 }));
    s = ok(reduceSimultaneous(rules, s, { type: "set_active", activeIds: ["ana", "bob"] }, { now: 2100 }));
    expect(s.phase).toBe("reveal");
  });
});

describe("règles des jeux multijoueurs", () => {
  const build = (id: (typeof MULTI_GAME_IDS)[number], count = 3) =>
    MULTI_GAMES[id].build({ players, count, rng: createRng(7), difficulty: 3, usedIds: new Set() });

  it("Juste chiffre : 100 au plus proche, 50 au deuxième, ex æquo au même rang", () => {
    expect(estimatePoints(100, { a: 90, b: 120, c: 101 })).toEqual({ a: 50, b: 0, c: 100 });
    expect(estimatePoints(100, { a: 95, b: 105, c: 200 })).toEqual({ a: 100, b: 100, c: 0 });
  });
  it("La majorité : seuls ceux de la majorité unique marquent", () => {
    const item = build("la-majorite", 1)[0] as { id: string; options: string[] };
    const rules = MULTI_GAMES["la-majorite"].rules;
    expect(rules.score(item, { a: 0, b: 0, c: 1 })).toEqual({ a: 100, b: 100, c: 0 });
    expect(rules.score(item, { a: 0, b: 1 })).toEqual({ a: 0, b: 0 });
  });
  it("Chronologie : un ordre doit être une permutation complète", () => {
    const item = build("chronologie", 1)[0] as { id: string; events: unknown[] };
    const rules = MULTI_GAMES.chronologie.rules;
    const n = item.events.length;
    expect(rules.parse(item, Array.from({ length: n }, (_, i) => i))).not.toBeNull();
    expect(rules.parse(item, [0, 0, 1, 2].slice(0, n))).toBeNull();
    expect(rules.parse(item, "0123")).toBeNull();
  });
  it("aucune vue publique ne dévoile la réponse avant la révélation", () => {
    for (const id of MULTI_GAME_IDS) {
      const spec = MULTI_GAMES[id];
      for (const item of build(id)) {
        const text = JSON.stringify(spec.publicItem(item));
        expect(text, id).not.toMatch(/correctIndex|isTrue|"answer"|"year"/);
      }
    }
  });
  it("Juste chiffre refuse une estimation hors bornes et arrondit selon les décimales", () => {
    const item = build("juste-chiffre", 1)[0] as { id: string; min: number; max: number };
    const rules = MULTI_GAMES["juste-chiffre"].rules;
    expect(rules.parse(item, item.max + 1)).toBeNull();
    expect(rules.parse(item, item.min)).toBe(item.min);
  });
});

describe("codes de salon", () => {
  it("génère 6 caractères sans ambiguïté et accepte une saisie tolérante", () => {
    const code = generateRoomCode((n) => crypto.getRandomValues(new Uint8Array(n)));
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(normalizeRoomCode(` ${formatRoomCode(code).toLowerCase()} `)).toBe(code);
    expect(normalizeRoomCode("K0M-P2Q")).toBeNull();
  });
});

describe("salon · service serveur", () => {
  const deps = { now: 1000, seed: 42, randomBytes: (n: number) => crypto.getRandomValues(new Uint8Array(n)) };
  const now = () => 5000;

  async function lobby(names: [string, string, string?][] = [["ana", "Ana", "26-40"], ["bob", "Bob", "6-10"], ["cleo", "Cléo"]]) {
    const store = new MemoryRoomStore();
    const [host, ...others] = names;
    const created = await createRoom(store, host[0], { name: host[1], ageBand: host[2] as never }, deps);
    if (!created.ok) throw new Error(created.error);
    for (const [id, name, age] of others) await actOnRoom(store, created.code, id, { type: "join", info: { name, ageBand: age as never } }, now);
    return { store, code: created.code };
  }
  const state = async (store: MemoryRoomStore, code: string) => (await store.load(code))!.state as RoomState;

  /** Joue la manche en cours jusqu'au bout : chacun donne une réponse valide, l'organisateur avance. */
  async function playRound(store: MemoryRoomStore, code: string, ids: string[]) {
    for (let guard = 0; guard < 40; guard++) {
      const s = await state(store, code);
      if (s.status !== "playing" || !s.round) return s;
      const rs = s.round.state;
      if (rs.phase === "question") {
        const item = rs.items[rs.index] as { options?: string[]; min?: number; events?: unknown[] };
        const value = s.round.gameId === "info-intox" ? true : s.round.gameId === "juste-chiffre" ? item.min : s.round.gameId === "chronologie" ? item.events!.map((_, i) => i) : 0;
        for (const id of ids) await actOnRoom(store, code, id, { type: "submit", value }, now);
      } else await actOnRoom(store, code, ids[0], { type: "next" }, now);
    }
    return state(store, code);
  }

  it("crée un salon, fait rejoindre des joueurs et refuse les doublons de nom", async () => {
    const { store, code } = await lobby();
    expect((await state(store, code)).players.map((p) => p.name)).toEqual(["Ana", "Bob", "Cléo"]);
    expect(await actOnRoom(store, code, "dan", { type: "join", info: { name: "bob" } }, now)).toEqual({ ok: false, error: "name_taken" });
    expect(await peekRoom(store, code)).toEqual({ ok: true, hostName: "Ana", players: 3, status: "lobby" });
  });
  it("seul l'organisateur règle et lance la partie", async () => {
    const { store, code } = await lobby();
    expect(await actOnRoom(store, code, "bob", { type: "start" }, now)).toEqual({ ok: false, error: "host_only" });
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "quiz", length: "quick", timerSeconds: null } }, now);
    const started = await actOnRoom(store, code, "ana", { type: "start" }, now);
    expect(started.ok && started.snapshot.view.round?.gameId).toBe("quiz");
    expect(started.ok && started.snapshot.view.round?.total).toBe(5);
  });
  it("une partie Mix enchaîne des jeux différents, avec entracte, jusqu'aux résultats", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "mix", length: "quick" } }, now);
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    const games: string[] = [];
    for (let r = 0; r < 3; r++) {
      games.push((await state(store, code)).round!.gameId);
      const after = await playRound(store, code, ["ana", "bob", "cleo"]);
      if (r < 2) {
        expect(after.status).toBe("intermission");
        expect(await actOnRoom(store, code, "bob", { type: "next_round" }, now)).toEqual({ ok: false, error: "host_only" });
        await actOnRoom(store, code, "ana", { type: "next_round" }, now);
      } else expect(after.status).toBe("finished");
    }
    expect(new Set(games).size).toBe(3);
    const view = roomPublicView(await state(store, code));
    expect(view.history).toHaveLength(3);
    // Chaque manche rapporte au plus 100 points : tous les jeux pèsent autant.
    Object.values(view.totals).forEach((total) => expect(total).toBeLessThanOrEqual(300));
  });
  it("à 2 joueurs, La majorité (3 minimum) n'est jamais tirée en Mix", async () => {
    const { store, code } = await lobby([["ana", "Ana"], ["bob", "Bob"]]);
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "mix", length: "evening" } }, now);
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    for (let r = 0; r < 10; r++) {
      const s = await state(store, code);
      if (s.status === "finished") break;
      if (s.status === "intermission") await actOnRoom(store, code, "ana", { type: "next_round" }, now);
      expect((await state(store, code)).round!.gameId).not.toBe("la-majorite");
      await playRound(store, code, ["ana", "bob"]);
    }
    expect(await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "la-majorite" } }, now)).toMatchObject({ ok: true });
  });
  it("en équipes : équipes équilibrées et score d'équipe ; tous ensemble : score collectif", async () => {
    const { store, code } = await lobby([["ana", "Ana", "26-40"], ["bob", "Bob", "6-10"], ["cleo", "Cléo", "71+"], ["dan", "Dan", "15-17"]]);
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "quiz", length: "quick", participation: "teams" } }, now);
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    await playRound(store, code, ["ana", "bob", "cleo", "dan"]);
    const view = roomPublicView(await state(store, code));
    expect(view.teams).toHaveLength(2);
    expect(view.teams.flatMap((t) => t.memberIds).sort()).toEqual(["ana", "bob", "cleo", "dan"]);
    expect(Object.keys(view.teamTotals)).toHaveLength(2);
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { participation: "coop" } }, now);
    await actOnRoom(store, code, "ana", { type: "rematch" }, now);
    await playRound(store, code, ["ana", "bob", "cleo", "dan"]);
    const coop = roomPublicView(await state(store, code));
    expect(coop.settings.participation).toBe("coop");
    expect(coop.collective.max).toBe(100);
  });
  it("après une partie, l'organisateur revient au salon pour changer de jeu (Reconnais le son puis Blind test)", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "reconnais-le-son" } }, now);
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    expect((await playRound(store, code, ["ana", "bob", "cleo"])).status).toBe("finished");
    expect((await actOnRoom(store, code, "bob", { type: "to_lobby" }, now)).ok).toBe(false);
    expect((await actOnRoom(store, code, "ana", { type: "to_lobby" }, now)).ok).toBe(true);
    const back = await state(store, code);
    expect(back.status).toBe("lobby");
    expect(back.round).toBeNull();
    expect(back.players.filter((p) => !p.left)).toHaveLength(3);
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "blind-test" } }, now);
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    expect((await state(store, code)).round?.gameId).toBe("blind-test");
  });
  it("l'acteur d'une réponse est toujours le joueur authentifié, et sa réponse reste privée", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "quiz" } }, now);
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    const r = await actOnRoom(store, code, "bob", { type: "submit", value: 0 }, now);
    expect(r.ok && r.snapshot.view.round?.answeredIds).toEqual(["bob"]);
    expect(r.ok && r.snapshot.me.mine).toBe(0);
    expect(r.ok && JSON.stringify(r.snapshot.view)).not.toContain('"submissions"');
  });
  it("deux réponses simultanées sont toutes les deux enregistrées (réessai après conflit)", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "quiz" } }, now);
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    const [a, b] = await Promise.all([actOnRoom(store, code, "ana", { type: "submit", value: 0 }, now), actOnRoom(store, code, "bob", { type: "submit", value: 1 }, now)]);
    expect(a.ok && b.ok).toBe(true);
    expect(Object.keys((await state(store, code)).round!.state.submissions[0]).sort()).toEqual(["ana", "bob"]);
  });
  it("si l'organisateur part, le joueur arrivé le plus tôt prend le relais", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "leave" }, now);
    const s = await state(store, code);
    expect(s.hostId).toBe("bob");
    expect(s.players.map((p) => p.id)).toEqual(["bob", "cleo"]);
  });
  it("un non-membre ne lit pas le salon, et la vue publique ne contient jamais d'âge", async () => {
    const { store, code } = await lobby();
    expect(await readSnapshot(store, code, "intrus", 0)).toEqual({ ok: false, error: "not_a_member" });
    expect(JSON.stringify(roomPublicView(await state(store, code)))).not.toContain("ageBand");
  });
  it("la revanche ne repose aucun contenu déjà joué dans le salon", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "quiz", length: "quick" } }, now);
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    const first = (await state(store, code)).round!.state.items.map((i) => i.id);
    await playRound(store, code, ["ana", "bob", "cleo"]);
    await actOnRoom(store, code, "ana", { type: "rematch" }, now);
    const second = (await state(store, code)).round!.state.items.map((i) => i.id);
    expect(second.some((id) => first.includes(id))).toBe(false);
  });
  it("les contenus respectent l'âge du plus jeune joueur", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "quiz" } }, now);
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    const { allQuizItems } = await import("@/content");
    const byId = new Map(allQuizItems().map((i) => [i.id, i]));
    (await state(store, code)).round!.state.items.forEach((q) => expect(byId.get(q.id)!.minAge).toBeLessThanOrEqual(6));
  });
});
