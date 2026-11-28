"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useAccount } from "@/features/account/store";
import { t } from "@/i18n";
import { getBrowserClient } from "@/lib/supabase/browser";

interface Row {
  id: string;
  game_type: string;
  status: string;
  version: number;
  payload: { prompt?: string; statement?: string; answer?: string; word?: string };
}

/** Vrai si le joueur connecté est administrateur (contrôle d'affichage ; la base revérifie). */
export function useIsAdmin(): boolean {
  const account = useAccount();
  return account.status === "signed-in" && account.profile?.role === "admin";
}

/** Import en base d'un pack déjà vérifié (route serveur, qui revalide tout). */
export async function importPack(raw: string): Promise<{ ok: true; count: number } | { ok: false; errors: string[] }> {
  try {
    const response = await fetch("/api/contenus/import", { method: "POST", body: raw, headers: { "content-type": "application/json" } });
    const body = (await response.json()) as { imported?: number; details?: string[] };
    return response.ok ? { ok: true, count: body.imported ?? 0 } : { ok: false, errors: body.details ?? [t.admin.importRefused] };
  } catch {
    return { ok: false, errors: [t.account.errors.network] };
  }
}

/** Administration minimale : contenus en base et changement de statut (publier, relecture, archiver). */
export function AdminContent({ refreshKey }: { refreshKey: number }) {
  const isAdmin = useIsAdmin();
  const [rows, setRows] = useState<Row[] | null>(null);

  const load = useCallback(async () => {
    const client = getBrowserClient();
    if (!client) return;
    const { data } = await client.from("content_items").select("id, game_type, status, version, payload").order("updated_at", { ascending: false }).limit(200);
    setRows((data as Row[] | null) ?? []);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isAdmin) void load();
  }, [isAdmin, load, refreshKey]);

  async function setStatus(id: string, status: "published" | "review" | "archived") {
    const client = getBrowserClient();
    if (!client) return;
    // Publier, c'est attester la relecture : la date de vérification est enregistrée.
    const patch = status === "published" ? { status, verified_at: new Date().toISOString().slice(0, 10) } : { status };
    await client.from("content_items").update(patch).eq("id", id);
    await load();
  }

  if (!isAdmin) return null;
  return (
    <section className="mt-8 rounded-[24px] bg-surface p-4 shadow-soft" aria-labelledby="admin-title">
      <h2 id="admin-title" className="font-display text-xl font-extrabold">
        {t.admin.dbTitle}
      </h2>
      <p className="mt-1 text-sm text-muted">{t.admin.dbIntro}</p>
      {rows && rows.length === 0 && <p className="mt-3 text-sm text-muted">{t.admin.dbEmpty}</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {(rows ?? []).map((r) => (
          <li key={r.id} className="rounded-[18px] bg-table p-3">
            <p className="text-xs font-bold text-muted">
              {r.game_type} · {t.admin.status[r.status] ?? r.status} · v{r.version}
            </p>
            <p className="mt-0.5 font-bold">{r.payload.prompt ?? r.payload.statement ?? r.payload.answer ?? r.payload.word ?? r.id}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {r.status !== "published" && (
                <Button size="md" onClick={() => void setStatus(r.id, "published")}>
                  {t.admin.publish}
                </Button>
              )}
              {r.status === "published" && (
                <Button size="md" variant="secondary" onClick={() => void setStatus(r.id, "review")}>
                  {t.admin.unpublish}
                </Button>
              )}
              {r.status !== "archived" && (
                <Button size="md" variant="ghost" onClick={() => void setStatus(r.id, "archived")}>
                  {t.admin.archive}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
