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
  const { data, error } = await supabase.auth.getUser();
  if (error) console.error("[salons] session refusée :", error.message);
  return data.user?.id ?? null;
}

/**
 * Requête venue de l'application elle-même (défense contre les requêtes d'un autre site).
 * Derrière l'hébergeur, l'adresse interne peut différer : on compare l'hôte public demandé.
 */
export function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? request.nextUrl.host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Erreur inattendue (base injoignable, fonction absente…) : journalisée côté serveur.
 * Sur les aperçus uniquement, un détail technique est renvoyé pour faciliter le diagnostic ;
 * jamais en production.
 */
export function failUnexpected(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error("[salons]", message);
  const detail = process.env.VERCEL_ENV === "production" ? undefined : message.slice(0, 200);
  return NextResponse.json({ error: "server_error", detail }, { status: 500, headers: { "cache-control": "no-store" } });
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

/** Réponse : nombre (choix, estimation), booléen (info ou intox) ou ordre (liste d'indices). */
const submissionValue = z.union([z.number().finite(), z.boolean(), z.array(z.number().int().min(0).max(9)).max(10)]);

export const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("leave") }),
  z.object({
    type: z.literal("update_settings"),
    settings: z.object({
      mode: z.enum(["mix", "quiz", "info-intox", "juste-chiffre", "la-majorite", "chronologie", "reconnais-le-son", "blind-test"]).optional(),
      length: z.enum(["quick", "standard", "evening"]).optional(),
      difficulty: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).optional(),
      timerSeconds: z.union([z.literal(15), z.literal(20), z.literal(30), z.null()]).optional(),
      participation: z.enum(["solo", "teams", "coop"]).optional(),
    }),
  }),
  z.object({ type: z.literal("transfer_host"), to: z.string().min(1).max(64) }),
  z.object({ type: z.literal("start") }),
  z.object({ type: z.literal("submit"), value: submissionValue }),
  z.object({ type: z.literal("close") }),
  z.object({ type: z.literal("force_close") }),
  z.object({ type: z.literal("next") }),
  z.object({ type: z.literal("next_round") }),
  z.object({ type: z.literal("rematch") }),
  z.object({ type: z.literal("to_lobby") }),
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
