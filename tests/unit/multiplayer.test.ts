import { describe, expect, it } from "vitest";
import type { Player } from "@/engine/core/types";
import type { AnswerQuestion } from "@/engine/mechanics/answer/reducer";
import { createSimState, reduceSim, simPrivateView, simPublicView, type SimState } from "@/engine/mechanics/answer/simultaneous";
import { formatRoomCode, generateRoomCode, normalizeRoomCode } from "@/multiplayer/code";
import { MemoryRoomStore } from "@/multiplayer/memoryStore";
import { roomPublicView, type RoomState } from "@/multiplayer/room";
import { actOnRoom, createRoom, peekRoom, readSnapshot } from "@/multiplayer/service";

const players: Player[] = ["ana", "bob", "cleo"].map((id, i) => ({ id, name: id, avatar: { shape: "round", color: (["sage", "rose", "sky"] as const)[i] } }));
const q = (id: string): AnswerQuestion => ({ id, prompt: `Question ${id} ?`, options: ["A", "B", "C"], correctIndex: 1, category: "science" });
const ok = <S,>(r: { ok: true; state: S } | { ok: false; error: string }): S => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

describe("quiz simultané · mécanique", () => {
  const start = (): SimState => createSimState(players, [q("1"), q("2")], 20, 1000);

  it("révèle dès que tout le monde a répondu, et compte 100 par bonne réponse", () => {
    let s = start();
    s = ok(reduceSim(s, { type: "answer", playerId: "ana", choice: 1 }, { now: 2000 }));
    s = ok(reduceSim(s, { type: "answer", playerId: "bob", choice: 0 }, { now: 3000 }));
    expect(s.phase).toBe("question");
    s = ok(reduceSim(s, { type: "answer", playerId: "cleo", choice: 1 }, { now: 4000 }));
    expect(s.phase).toBe("reveal");
    expect(s.scores).toEqual({ ana: 100, bob: 0, cleo: 100 });
    expect(s.answers[0].ana.elapsedMs).toBe(1000);
  });
  it("refuse une deuxième réponse, un choix invalide et une réponse trop tardive", () => {
    let s = ok(reduceSim(start(), { type: "answer", playerId: "ana", choice: 1 }, { now: 2000 }));
    expect(reduceSim(s, { type: "answer", playerId: "ana", choice: 0 }, { now: 2500 })).toEqual({ ok: false, error: "already_answered" });
    expect(reduceSim(s, { type: "answer", playerId: "bob", choice: 9 }, { now: 2500 })).toEqual({ ok: false, error: "invalid_choice" });
    expect(reduceSim(s, { type: "answer", playerId: "bob", choice: 1 }, { now: 1000 + 20000 + 400 }).ok).toBe(true);
    s = start();
    expect(reduceSim(s, { type: "answer", playerId: "bob", choice: 1 }, { now: 1000 + 20000 + 600 })).toEqual({ ok: false, error: "too_late" });
  });
  it("la clôture à l'échéance est vérifiée avec l'heure du serveur et n'a lieu qu'une fois", () => {
    const s = start();
    expect(reduceSim(s, { type: "close" }, { now: 20000 })).toEqual({ ok: false, error: "not_yet" });
    const closed = ok(reduceSim(s, { type: "close" }, { now: 21000 }));
    expect(closed.phase).toBe("reveal");
    expect(reduceSim(closed, { type: "close" }, { now: 21001 })).toEqual({ ok: false, error: "wrong_phase" });
  });
  it("un joueur parti ne bloque plus la révélation", () => {
    let s = ok(reduceSim(start(), { type: "answer", playerId: "ana", choice: 1 }, { now: 2000 }));
    s = ok(reduceSim(s, { type: "answer", playerId: "bob", choice: 1 }, { now: 2000 }));
    s = ok(reduceSim(s, { type: "set_active", activeIds: ["ana", "bob"] }, { now: 2500 }));
    expect(s.phase).toBe("reveal");
  });
  it("les vues ne dévoilent ni la bonne réponse ni les choix des autres avant la révélation", () => {
    const s = ok(reduceSim(start(), { type: "answer", playerId: "ana", choice: 2 }, { now: 2000 }));
    const pub = simPublicView(s);
    expect(pub.reveal).toBeNull();
    expect(pub.answeredIds).toEqual(["ana"]);
    expect(JSON.stringify(pub)).not.toContain("correctIndex");
    expect(simPrivateView(s, "ana").myChoice).toBe(2);
    expect(simPrivateView(s, "bob").myChoice).toBeNull();
  });
});

describe("codes de salon", () => {
  it("génère 6 caractères sans ambiguïté et accepte une saisie tolérante", () => {
    const code = generateRoomCode((n) => crypto.getRandomValues(new Uint8Array(n)));
    expect(code).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
    expect(normalizeRoomCode(` ${formatRoomCode(code).toLowerCase()} `)).toBe(code);
    expect(normalizeRoomCode("K0M-P2Q")).toBeNull();
    expect(normalizeRoomCode("ABC")).toBeNull();
  });
});

describe("salon · service serveur", () => {
  const deps = { now: 1000, seed: 42, randomBytes: (n: number) => crypto.getRandomValues(new Uint8Array(n)) };
  const now = () => 5000;

  async function lobby(store = new MemoryRoomStore()) {
    const created = await createRoom(store, "ana", { name: "Ana", ageBand: "26-40" }, deps);
    if (!created.ok) throw new Error(created.error);
    const code = created.code;
    await actOnRoom(store, code, "bob", { type: "join", info: { name: "Bob", ageBand: "6-10" } }, now);
    await actOnRoom(store, code, "cleo", { type: "join", info: { name: "Cléo" } }, now);
    return { store, code };
  }

  it("crée un salon, fait rejoindre des joueurs et refuse les doublons de nom", async () => {
    const { store, code } = await lobby();
    expect((await store.load(code))!.state.players.map((p) => p.name)).toEqual(["Ana", "Bob", "Cléo"]);
    expect(await actOnRoom(store, code, "dan", { type: "join", info: { name: "bob" } }, now)).toEqual({ ok: false, error: "name_taken" });
    expect(await peekRoom(store, code)).toEqual({ ok: true, hostName: "Ana", players: 3, status: "lobby" });
  });
  it("seul l'organisateur règle et lance la partie", async () => {
    const { store, code } = await lobby();
    expect(await actOnRoom(store, code, "bob", { type: "start" }, now)).toEqual({ ok: false, error: "host_only" });
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { questions: 5, timerSeconds: null } }, now);
    const started = await actOnRoom(store, code, "ana", { type: "start" }, now);
    expect(started.ok && started.snapshot.view.status).toBe("playing");
    expect(started.ok && started.snapshot.view.game?.total).toBe(5);
  });
  it("l'acteur d'une réponse est toujours le joueur authentifié", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    const r = await actOnRoom(store, code, "bob", { type: "answer", choice: 0 }, now);
    expect(r.ok && r.snapshot.view.game?.answeredIds).toEqual(["bob"]);
    expect(r.ok && r.snapshot.me.game?.myChoice).toBe(0);
  });
  it("les questions respectent l'âge du plus jeune joueur", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    const state = (await store.load(code))!.state as RoomState;
    const { allQuizItems } = await import("@/content");
    const byId = new Map(allQuizItems().map((i) => [i.id, i]));
    state.game!.questions.forEach((question) => expect(byId.get(question.id)!.minAge).toBeLessThanOrEqual(6));
  });
  it("deux réponses simultanées sont toutes les deux enregistrées (réessai après conflit)", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    const [a, b] = await Promise.all([
      actOnRoom(store, code, "ana", { type: "answer", choice: 0 }, now),
      actOnRoom(store, code, "bob", { type: "answer", choice: 1 }, now),
    ]);
    expect(a.ok && b.ok).toBe(true);
    expect(Object.keys((await store.load(code))!.state.game!.answers[0]).sort()).toEqual(["ana", "bob"]);
  });
  it("si l'organisateur part, le joueur arrivé le plus tôt prend le relais", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "leave" }, now);
    const s = (await store.load(code))!.state;
    expect(s.hostId).toBe("bob");
    expect(s.players.map((p) => p.id)).toEqual(["bob", "cleo"]);
  });
  it("un non-membre ne lit pas le salon, et la vue publique ne contient jamais d'âge", async () => {
    const { store, code } = await lobby();
    expect(await readSnapshot(store, code, "intrus", 0)).toEqual({ ok: false, error: "not_a_member" });
    const view = roomPublicView((await store.load(code))!.state);
    expect(JSON.stringify(view)).not.toContain("ageBand");
    expect(store.sent.at(-1)!.topic.startsWith(`room:${code}`)).toBe(true);
  });
  it("une partie complète se termine et permet la revanche avec d'autres questions", async () => {
    const { store, code } = await lobby();
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { questions: 5 } }, now);
    await actOnRoom(store, code, "ana", { type: "start" }, now);
    const firstIds = (await store.load(code))!.state.game!.questions.map((x) => x.id);
    for (let i = 0; i < 5; i++) {
      for (const id of ["ana", "bob", "cleo"]) await actOnRoom(store, code, id, { type: "answer", choice: 0 }, now);
      await actOnRoom(store, code, "ana", { type: "next" }, now);
    }
    expect((await store.load(code))!.state.status).toBe("finished");
    await actOnRoom(store, code, "ana", { type: "rematch" }, now);
    const second = (await store.load(code))!.state.game!.questions.map((x) => x.id);
    expect(second.some((id) => firstIds.includes(id))).toBe(false);
  });
});
