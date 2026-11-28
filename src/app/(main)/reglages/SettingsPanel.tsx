"use client";

import { AccountCard } from "@/features/account/AccountCard";
import { t } from "@/i18n";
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
      <AccountCard />
      <section>
        <h2 className="mb-2 text-sm font-bold">{t.settings.appearance}</h2>
        <Segmented
          label={t.settings.appearance}
          value={theme}
          options={[
            { value: "light", label: t.settings.themes.light },
            { value: "dark", label: t.settings.themes.dark },
            { value: "system", label: t.settings.themes.system },
          ]}
          onChange={setTheme}
        />
        <p className="mt-2 px-2 text-sm text-muted">{t.settings.appearanceHint}</p>
      </section>
      <section>
        <h2 className="mb-2 text-sm font-bold">{t.settings.motion}</h2>
        <Segmented
          label={t.settings.motion}
          value={motion}
          options={[
            { value: "full", label: t.settings.motions.full },
            { value: "reduced", label: t.settings.motions.reduced },
          ]}
          onChange={setMotion}
        />
      </section>
      <section>
        <h2 className="mb-2 text-sm font-bold">{t.settings.textSize}</h2>
        <Segmented
          label={t.settings.textSize}
          value={comfort}
          options={[
            { value: "normal", label: t.settings.textSizes.normal },
            { value: "large", label: t.settings.textSizes.large },
          ]}
          onChange={setComfort}
        />
      </section>
      <SavedTables />
      <Link href="/bibliotheque" className="press flex items-center gap-3 rounded-[22px] bg-surface p-4 shadow-soft">
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block font-display text-lg font-extrabold">{t.settings.libraryLink}</span>
          <span className="block text-sm text-muted">{t.settings.libraryHint}</span>
        </span>
        <Icon name="arrowRight" className="text-muted" />
      </Link>
      <section className="rounded-[22px] bg-surface p-4 text-sm leading-relaxed shadow-soft">
        <h2 className="font-display text-lg font-extrabold">{t.settings.about}</h2>
        <p className="mt-1 text-muted">
          {t.settings.aboutText(APP.name)}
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
        {t.settings.tables}
      </h2>
      {tables.length === 0 ? (
        <p className="rounded-[22px] bg-table p-4 text-sm text-muted">
          {t.settings.tablesEmpty}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tables.map((table) => (
            <li key={table.id} className="flex items-center gap-3 rounded-[22px] bg-surface p-3 shadow-soft">
              <span aria-hidden className="flex -space-x-2">
                {table.players.slice(0, 3).map((p) => (
                  <Token key={p.id} avatar={p.avatar} size={28} />
                ))}
              </span>
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-bold">{table.name}</span>
                <span className="block truncate text-xs text-muted">{table.players.map((p) => p.name).join(", ")}</span>
              </span>
              <button
                type="button"
                onClick={() => setTables(deleteTable(table.id))}
                aria-label={t.settings.deleteTable(table.name)}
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
