import type { NextRequest } from "next/server";
import { randomSeed } from "@/engine/core/rng";
import type { JoinInfo } from "@/multiplayer/room";
import { fail, failUnexpected, getActorId, getRoomStore, isSameOrigin, joinInfoSchema, okJson, readJson } from "@/multiplayer/server";
import { createRoom } from "@/multiplayer/service";

/** Créer un salon : le joueur authentifié (compte ou invité) en devient l'organisateur. */
async function handle(request: NextRequest) {
  if (!isSameOrigin(request)) return fail("forbidden", 403);
  const store = getRoomStore();
  if (!store) return fail("unavailable", 503);
  const actor = await getActorId();
  if (!actor) return fail("unauthorized", 401);
  const body = joinInfoSchema.safeParse(await readJson(request));
  if (!body.success) return fail("invalid_body");
  const result = await createRoom(store, actor, body.data as JoinInfo, {
    now: Date.now(),
    seed: randomSeed(),
    randomBytes: (n) => crypto.getRandomValues(new Uint8Array(n)),
  });
  return result.ok ? okJson({ code: result.code, snapshot: result.snapshot }) : fail(result.error);
}

export async function POST(request: NextRequest) {
  try {
    return await handle(request);
  } catch (error) {
    return failUnexpected(error);
  }
}
