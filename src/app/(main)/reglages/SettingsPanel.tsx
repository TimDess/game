"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/ui/Pill";
import { Token } from "@/components/ui/Token";
import { deleteTable, loadSavedTables, type SavedTable } from "@/features/local-party/savedTables";
import { APP } from "@/config/app";
import { useComfortPreference, useMotionPreference, useThemePreference } from "@/features/theme/usePreferences";

export function SettingsPanel() {
  const { theme, setTheme } = useThemePreference();
  const { motion, setMotion } = useMotionPreference();
  const { comfort, setComfort } = useComfortPreference();
  return (
    <div className="mt-6 flex flex-col gap-6">
      <section>
        <h2 className="mb-2 text-sm font-bold">Apparence</h2>
        <Segmented
          label="Apparence"
          value={theme}
          options={[
            { value: "light", label: "Clair" },
            { value: "dark", label: "Sombre" },
            { value: "system", label: "Automatique" },
          ]}
          onChange={setTheme}
        />
        <p className="mt-2 px-2 text-sm text-muted">Automatique suit le réglage de ton téléphone.</p>
      </section>
      <section>
        <h2 className="mb-2 text-sm font-bold">Animations</h2>
        <Segmented
          label="Animations"
          value={motion}
          options={[
            { value: "full", label: "Complètes" },
            { value: "reduced", label: "Réduites" },
          ]}
          onChange={setMotion}
        />
      </section>
      <section>
        <h2 className="mb-2 text-sm font-bold">Taille du texte</h2>
        <Segmented
          label="Taille du texte"
          value={comfort}
          options={[
            { value: "normal", label: "Normale" },
            { value: "large", label: "Grande" },
          ]}
          onChange={setComfort}
        />
      </section>
      <SavedTables />
      <Link href="/bibliotheque" className="press flex items-center gap-3 rounded-[22px] bg-surface p-4 shadow-soft">
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block font-display text-lg font-extrabold">Bibliothèque des contenus</span>
          <span className="block text-sm text-muted">Relire les questions, signaler une erreur, vérifier un import.</span>
        </span>
        <Icon name="arrowRight" className="text-muted" />
      </Link>
      <section className="rounded-[22px] bg-surface p-4 text-sm leading-relaxed shadow-soft">
        <h2 className="font-display text-lg font-extrabold">À propos</h2>
        <p className="mt-1 text-muted">
          {APP.name} est un nom provisoire. Version de développement : parties locales sur un seul téléphone, sans compte et sans
          envoi de données. Les questions du pack de démarrage sont en cours de relecture.
        </p>
      </section>
    </div>
  );
}

function SavedTables() {
  const [tables, setTables] = useState<SavedTable[]>([]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTables(loadSavedTables());
  }, []);
  return (
    <section aria-labelledby="tables-title">
      <h2 id="tables-title" className="mb-2 text-sm font-bold">
        Mes tablées
      </h2>
      {tables.length === 0 ? (
        <p className="rounded-[22px] bg-table p-4 text-sm text-muted">
          Aucune tablée enregistrée. Au moment de lancer une partie, touche « Enregistrer cette tablée » pour la retrouver ici et sur l&apos;écran « Qui est là ? ».
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tables.map((t) => (
            <li key={t.id} className="flex items-center gap-3 rounded-[22px] bg-surface p-3 shadow-soft">
              <span aria-hidden className="flex -space-x-2">
                {t.players.slice(0, 3).map((p) => (
                  <Token key={p.id} avatar={p.avatar} size={28} />
                ))}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-bold">{t.name}</span>
                <span className="block truncate text-xs text-muted">{t.players.map((p) => p.name).join(", ")}</span>
              </span>
              <button
                type="button"
                onClick={() => setTables(deleteTable(t.id))}
                aria-label={`Supprimer la tablée ${t.name}`}
                className="press inline-flex size-11 items-center justify-center rounded-full text-muted"
              >
                <Icon name="trash" size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
