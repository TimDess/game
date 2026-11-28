"use client";

import { Segmented } from "@/components/ui/Pill";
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
