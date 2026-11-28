import { NextResponse, type NextRequest } from "next/server";
import { validatePack } from "@/features/library/contentView";
import { createRouteClient } from "@/lib/supabase/server";

/**
 * Import d'un pack en base, réservé aux administrateurs.
 * Le pack est validé côté serveur avec le schéma Zod de son jeu ; la base revérifie le rôle (RLS).
 * Un contenu importé arrive toujours au statut « relecture » : la publication est une action séparée.
 */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const supabase = await createRouteClient();
  if (!supabase) return NextResponse.json({ error: "unavailable" }, { status: 503 });

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (isAdmin !== true) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const raw = await request.text();
  if (raw.length > 2_000_000) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const result = validatePack(raw);
  if (!result.ok) return NextResponse.json({ error: "invalid", details: result.errors }, { status: 422 });

  const rows = result.items.map((item) => ({
    id: item.id,
    game_type: item.game,
    status: "review",
    category: item.category,
    difficulty: item.difficulty,
    min_age: item.minAge,
    rating: item.rating,
    decades: item.decades ?? [],
    scope: item.scope,
    payload: item,
    verified_at: null,
  }));
  const { error } = await supabase.from("content_items").upsert(rows, { onConflict: "id" });
  if (error) return NextResponse.json({ error: "db_error" }, { status: 500 });
  return NextResponse.json({ imported: rows.length });
}
