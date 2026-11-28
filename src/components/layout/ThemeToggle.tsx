"use client";

import { t } from "@/i18n";
import { IconButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { useResolvedTheme, useThemePreference } from "@/features/theme/usePreferences";

/** Bascule rapide clair/sombre. Le mode « automatique » se règle dans Réglages. */
export function ThemeToggle() {
  const resolved = useResolvedTheme();
  const { setTheme } = useThemePreference();
  const next = resolved === "dark" ? "light" : "dark";
  return (
    <IconButton label={next === "dark" ? t.theme.toDark : t.theme.toLight} onClick={() => setTheme(next)}>
      <Icon name={resolved === "dark" ? "sun" : "moon"} />
    </IconButton>
  );
}
