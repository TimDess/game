import "server-only";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { AGE_BANDS, AVATAR_COLORS, AVATAR_SHAPES } from "@/engine/core/types";
import { createAdminClient, createRouteClient } from "@/lib/supabase/server";
import { normalizeRoomCode } from "./code";
import { sharedMemoryStore } from "./memoryStore";
import type { RoomStore } from "./service";
import { SupabaseRoomStore } from "./supabaseStore";

/**
 * Mode « mémoire » : uniquement pour les tests de bout en bout (variable MULTIPLAYER_STORE=memory,
 * jamais définie sur Vercel). Les salons vivent dans le processus et l'identité est un cookie de test.
 */
const memoryMode = () => process.env.MULTIPLAYER_STORE === "memory";

export function getRoomStore(): RoomStore | null {
  if (memoryMode()) return sharedMemoryStore();
  const admin = createAdminClient();
  return admin ? new SupabaseRoomStore(admin) : null;
}

/** Identité du joueur : session Supabase (compte ou invité anonyme), vérifiée auprès de Supabase Auth. */
export async function getActorId(): Promise<string | null> {
  if (memoryMode()) {
    const store = await cookies();
    let id = store.get("gb_test_player")?.value;
    if (!id) {
      id = crypto.randomUUID();
      store.set("gb_test_player", id, { httpOnly: true, sameSite: "lax", path: "/" });
    }
    return id;
  }
  const supabase = await createRouteClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  return !origin || origin === request.nextUrl.origin;
}

export function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status, headers: { "cache-control": "no-store" } });
}

export function okJson(body: unknown) {
  return NextResponse.json(body, { headers: { "cache-control": "no-store" } });
}

export function parseCode(raw: string): string | null {
  return normalizeRoomCode(decodeURIComponent(raw));
}

const avatarSchema = z.object({ shape: z.enum(AVATAR_SHAPES), color: z.enum(AVATAR_COLORS) });
export const joinInfoSchema = z.object({
  name: z.string().min(1).max(40),
  avatar: avatarSchema.optional(),
  ageBand: z.enum(AGE_BANDS.map((b) => b.id) as [string, ...string[]]).optional(),
});

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("leave") }),
  z.object({
    type: z.literal("update_settings"),
    settings: z.object({
      questions: z.union([z.literal(5), z.literal(10), z.literal(15)]).optional(),
      difficulty: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
      timerSeconds: z.union([z.literal(15), z.literal(20), z.literal(30), z.null()]).optional(),
    }),
  }),
  z.object({ type: z.literal("transfer_host"), to: z.string().min(1).max(64) }),
  z.object({ type: z.literal("start") }),
  z.object({ type: z.literal("answer"), choice: z.number().int().min(0).max(3) }),
  z.object({ type: z.literal("close") }),
  z.object({ type: z.literal("force_close") }),
  z.object({ type: z.literal("next") }),
  z.object({ type: z.literal("rematch") }),
]);

export async function readJson(request: NextRequest): Promise<unknown> {
  const text = await request.text();
  if (text.length > 10_000) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
