import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { allSongItems, allSoundItems } from "@/content";
import { soundItemSchema } from "@/content/schema";
import { createRng } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { createHostState, hostMaxScores, reduceHost } from "@/engine/mechanics/host/reducer";
import { MULTI_GAMES } from "@/games/multi/rules";
import { createRound } from "@/games/rounds";
import { MemoryRoomStore } from "@/multiplayer/memoryStore";
import { playableGames, type RoomState } from "@/multiplayer/room";
import { actOnRoom, createRoom } from "@/multiplayer/service";
import { youtubeSearchUrl } from "@/media";

const players: Player[] = ["ana", "bob", "cleo"].map((id, i) => ({ id, name: id, avatar: { shape: "round", color: (["sage", "rose", "sky"] as const)[i] } }));
const ok = <S,>(r: { ok: true; state: S } | { ok: false; error: string }): S => {
  if (!r.ok) throw new Error(r.error);
  return r.state;
};

describe("contenus médias", () => {
  it("chaque son a un fichier opaque, un auteur, une licence libre et une source", () => {
    expect(allSoundItems().length).toBeGreaterThanOrEqual(15);
    for (const s of allSoundItems()) {
      expect(s.file).toMatch(/^\/sons\/[a-z0-9]{6}\.mp3$/);
      // Le nom du fichier ne doit jamais contenir la réponse.
      expect(s.file.toLowerCase()).not.toContain(s.id.replace("son-", ""));
      expect(s.credit.author.length).toBeGreaterThan(0);
      expect(s.credit.sourceUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\//);
    }
  });
  it("chaque son du pack existe dans public/sons, et aucun fichier n'est orphelin", () => {
    const files = allSoundItems().map((s) => s.file);
    for (const f of files) expect(existsSync(join(process.cwd(), "public", f))).toBe(true);
    expect(readdirSync(join(process.cwd(), "public", "sons")).sort()).toEqual(files.map((f) => f.replace("/sons/", "")).sort());
  });
  it("refuse une licence non libre (NC, ND) pour un son", () => {
    const s = allSoundItems()[0];
    expect(soundItemSchema.safeParse({ ...s, credit: { ...s.credit, license: "CC BY-NC 4.0" } }).success).toBe(false);
  });
  it("le blind test ne contient que des métadonnées (titre, artiste, année), aucune piste audio", () => {
    expect(allSongItems().length).toBeGreaterThanOrEqual(50);
    for (const s of allSongItems()) {
      expect(Object.keys(s)).not.toContain("file");
      expect(s.decades?.[0]).toBe(`${Math.floor(s.year / 10) * 10}s`);
    }
  });
  it("le lien de révélation ouvre une recherche YouTube (pas de lecteur intégré)", () => {
    expect(youtubeSearchUrl("Dancing Queen", "ABBA")).toBe("https://www.youtube.com/results?search_query=Dancing%20Queen%20ABBA");
  });
});

describe("mécanique animateur (un seul téléphone)", () => {
  const items = [{ id: "a" }, { id: "b" }];
  it("le DJ ne peut pas marquer et son maximum est nul", () => {
    let s = createHostState(players, items, "ana");
    s = ok(reduceHost(s, { type: "reveal" }, { now: 0 }));
    expect(reduceHost(s, { type: "validate", correctPlayerIds: ["ana"] }, { now: 0 })).toEqual({ ok: false, error: "host_cannot_score" });
    s = ok(reduceHost(s, { type: "validate", correctPlayerIds: ["bob", "cleo"] }, { now: 0 }));
    expect(s.scores).toEqual({ ana: 0, bob: 100, cleo: 100 });
    expect(hostMaxScores(s)).toEqual({ ana: 0, bob: 200, cleo: 200 });
  });
  it("révéler puis valider, jusqu'à la fin de la manche", () => {
    let s = createHostState(players, items, null);
    expect(reduceHost(s, { type: "validate", correctPlayerIds: [] }, { now: 0 }).ok).toBe(false);
    for (let i = 0; i < 2; i++) {
      s = ok(reduceHost(s, { type: "reveal" }, { now: 0 }));
      s = ok(reduceHost(s, { type: "validate", correctPlayerIds: ["ana"] }, { now: 0 }));
    }
    expect(s.phase).toBe("finished");
    expect(s.scores.ana).toBe(200);
  });
  it("crée des manches locales : DJ tournant pour le blind test, sons mélangés", () => {
    const base = { players, seed: 3, difficulty: 3 as const, timerSeconds: null, size: "carte" as const, recentIds: new Set<string>() };
    const r0 = createRound("blind-test", { ...base, roundIndex: 0 });
    const r1 = createRound("blind-test", { ...base, roundIndex: 1 });
    expect(r0?.gameId === "blind-test" && r0.state.hostId).toBe("ana");
    expect(r1?.gameId === "blind-test" && r1.state.hostId).toBe("bob");
    const sound = createRound("reconnais-le-son", { ...base, roundIndex: 0 });
    expect(sound?.gameId === "reconnais-le-son" && sound.state.items.length).toBeGreaterThan(0);
  });
});

describe("multijoueur : Reconnais le son et blind test DJ", () => {
  it("la vue publique d'un son ne révèle pas la réponse", () => {
    const spec = MULTI_GAMES["reconnais-le-son"];
    for (const item of spec.build({ players, count: 5, rng: createRng(1), difficulty: 3, usedIds: new Set() })) {
      expect(JSON.stringify(spec.publicItem(item))).not.toMatch(/answerIndex|credit/);
    }
  });
  it("le blind test propose 4 titres dont le bon, sans dévoiler lequel", () => {
    const spec = MULTI_GAMES["blind-test"];
    const [item] = spec.build({ players, count: 1, rng: createRng(2), difficulty: 3, usedIds: new Set() }) as unknown as { id: string; title: string; options: string[] }[];
    expect(item.options).toHaveLength(4);
    expect(item.options).toContain(item.title);
    expect(JSON.stringify(spec.publicItem(item))).not.toMatch(/answerIndex|"title"|artist/);
  });
  it("le blind test n'est jamais tiré dans le Mix, Reconnais le son oui", () => {
    expect(playableGames(4, true)).not.toContain("blind-test");
    expect(playableGames(4, true)).toContain("reconnais-le-son");
    expect(playableGames(4, false)).toContain("blind-test");
  });
  it("en blind test, l'organisateur est DJ : il voit le titre en privé et ne joue pas", async () => {
    const store = new MemoryRoomStore();
    const now = () => 1000;
    const created = await createRoom(store, "ana", { name: "Ana" }, { now: 0, seed: 9, randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)) });
    if (!created.ok) throw new Error(created.error);
    const code = created.code;
    await actOnRoom(store, code, "bob", { type: "join", info: { name: "Bob" } }, now);
    await actOnRoom(store, code, "cleo", { type: "join", info: { name: "Cléo" } }, now);
    await actOnRoom(store, code, "ana", { type: "update_settings", settings: { mode: "blind-test", length: "quick" } }, now);
    const host = await actOnRoom(store, code, "ana", { type: "start" }, now);
    const bob = await actOnRoom(store, code, "bob", { type: "submit", value: 0 }, now);
    if (!host.ok || !bob.ok) throw new Error("échec");
    expect((host.snapshot.me.dj as { title: string }).title.length).toBeGreaterThan(0);
    expect(bob.snapshot.me.dj).toBeNull();
    expect(host.snapshot.view.round?.activeIds.sort()).toEqual(["bob", "cleo"]);
    expect(await actOnRoom(store, code, "ana", { type: "submit", value: 0 }, now)).toEqual({ ok: false, error: "unknown_player" });
    const state = (await store.load(code))!.state as RoomState;
    expect(state.round?.state.players.map((p) => p.id)).toEqual(["bob", "cleo"]);
  });
});
