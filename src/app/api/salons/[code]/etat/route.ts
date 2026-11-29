import type { NextRequest } from "next/server";
import { fail, getActorId, getRoomStore, okJson, parseCode } from "@/multiplayer/server";
import { readSnapshot } from "@/multiplayer/service";

/** Instantané pour un membre : vue publique + sa vue privée + l'heure du serveur (décalage d'horloge). */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/salons/[code]/etat">) {
  const code = parseCode((await ctx.params).code);
  if (!code) return fail("invalid_code");
  const store = getRoomStore();
  if (!store) return fail("unavailable", 503);
  const actor = await getActorId();
  if (!actor) return fail("unauthorized", 401);
  const result = await readSnapshot(store, code, actor, Date.now());
  return result.ok ? okJson({ code, snapshot: result.snapshot }) : fail(result.error, result.error === "room_not_found" ? 404 : 403);
}
