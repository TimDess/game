import type { NextRequest } from "next/server";
import type { JoinInfo } from "@/multiplayer/room";
import { fail, failUnexpected, getActorId, getRoomStore, isSameOrigin, joinInfoSchema, okJson, parseCode, readJson } from "@/multiplayer/server";
import { actOnRoom } from "@/multiplayer/service";

async function handle(request: NextRequest, ctx: RouteContext<"/api/salons/[code]/rejoindre">) {
  if (!isSameOrigin(request)) return fail("forbidden", 403);
  const code = parseCode((await ctx.params).code);
  if (!code) return fail("invalid_code");
  const actor = await getActorId();
  if (!actor) return fail("unauthorized", 401);
  const store = getRoomStore();
  if (!store) return fail("unavailable", 503);
  const body = joinInfoSchema.safeParse(await readJson(request));
  if (!body.success) return fail("invalid_body");
  const result = await actOnRoom(store, code, actor, { type: "join", info: body.data as JoinInfo }, Date.now);
  // Déjà membre (rechargement, deuxième onglet) : on renvoie simplement l'état actuel.
  if (!result.ok && result.error === "already_joined") {
    const { readSnapshot } = await import("@/multiplayer/service");
    const snap = await readSnapshot(store, code, actor, Date.now());
    return snap.ok ? okJson({ code, snapshot: snap.snapshot }) : fail(snap.error);
  }
  return result.ok ? okJson({ code, snapshot: result.snapshot }) : fail(result.error, result.error === "room_not_found" ? 404 : 400);
}

export async function POST(request: NextRequest, ctx: RouteContext<"/api/salons/[code]/rejoindre">) {
  try {
    return await handle(request, ctx);
  } catch (error) {
    return failUnexpected(error);
  }
}
