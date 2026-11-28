import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient, createRouteClient } from "@/lib/supabase/server";

/**
 * Suppression définitive du compte du joueur connecté.
 * L'identité est vérifiée auprès de Supabase Auth (pas seulement lue dans le cookie), puis le compte
 * est effacé avec la clé secrète, côté serveur. Les tables liées sont vidées en cascade par la base.
 */
export async function POST(request: NextRequest) {
  // Défense en profondeur contre les requêtes venues d'un autre site (en plus des cookies SameSite).
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const supabase = await createRouteClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return NextResponse.json({ error: "unavailable" }, { status: 503 });

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
  if (deleteError) return NextResponse.json({ error: "delete_failed" }, { status: 500 });
  return new NextResponse(null, { status: 204 });
}
