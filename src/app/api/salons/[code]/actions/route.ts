import type { NextRequest } from "next/server";
import type { RoomAction } from "@/multiplayer/room";
import { actionSchema, fail, getActorId, getRoomStore, isSameOrigin, okJson, parseCode, readJson } from "@/multiplayer/server";
import { actOnRoom } from "@/multiplayer/service";

/** Toute action de jeu passe par ici : identité vérifiée, format validé, règles appliquées par le serveur. */
export async function POST(request: NextRequest, ctx: RouteContext<"/api/salons/[code]/actions">) {
  if (!isSameOrigin(request)) return fail("forbidden", 403);
  const code = parseCode((await ctx.params).code);
  if (!code) return fail("invalid_code");
  const store = getRoomStore();
  if (!store) return fail("unavailable", 503);
  const actor = await getActorId();
  if (!actor) return fail("unauthorized", 401);
  const body = actionSchema.safeParse(await readJson(request));
  if (!body.success) return fail("invalid_body");
  const result = await actOnRoom(store, code, actor, body.data as RoomAction, Date.now);
  return result.ok ? okJson({ code, snapshot: result.snapshot }) : fail(result.error, result.error === "room_not_found" ? 404 : 409);
}
