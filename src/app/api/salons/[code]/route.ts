import type { NextRequest } from "next/server";
import { fail, failUnexpected, getRoomStore, okJson, parseCode } from "@/multiplayer/server";
import { peekRoom } from "@/multiplayer/service";

/** Aperçu avant de rejoindre (organisateur, nombre de joueurs, statut). Rien d'autre n'est dévoilé. */
async function handle(_request: NextRequest, ctx: RouteContext<"/api/salons/[code]">) {
  const code = parseCode((await ctx.params).code);
  if (!code) return fail("invalid_code");
  const store = getRoomStore();
  if (!store) return fail("unavailable", 503);
  const result = await peekRoom(store, code);
  return result.ok ? okJson(result) : fail(result.error, 404);
}

export async function GET(_request: NextRequest, ctx: RouteContext<"/api/salons/[code]">) {
  try {
    return await handle(_request, ctx);
  } catch (error) {
    return failUnexpected(error);
  }
}
