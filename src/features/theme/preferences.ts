/**
 * Préférences d'affichage stockées sur l'appareil (usage légitime du stockage local :
 * ce sont des réglages de confort, pas des données métier).
 */
export type ThemePreference = "light" | "dark" | "system";
export type MotionPreference = "full" | "reduced";
export type ComfortPreference = "normal" | "large";

export const STORAGE_KEYS = {
  theme: "gb.theme",
  motion: "gb.motion",
  comfort: "gb.comfort",
} as const;

/**
 * Script exécuté dans <head> avant le premier rendu, pour éviter tout flash de thème.
 * Il doit rester minuscule et autonome (pas d'import).
 */
export const PREFERENCES_BOOT_SCRIPT = `(function(){try{var d=document.documentElement;var t=localStorage.getItem("${STORAGE_KEYS.theme}")||"system";var dark=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);d.setAttribute("data-theme",dark?"dark":"light");var m=localStorage.getItem("${STORAGE_KEYS.motion}");if(m==="reduced")d.setAttribute("data-motion","reduced");var c=localStorage.getItem("${STORAGE_KEYS.comfort}");if(c==="large")d.setAttribute("data-comfort","large");}catch(e){}})();`;

export function readPreference<T extends string>(key: string, fallback: T, allowed: readonly T[]): T {
  try {
    const value = localStorage.getItem(key);
    return value && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Événement émis à chaque réglage modifié par le joueur (la synchronisation du compte l'écoute). */
export const PREFERENCE_EVENT = "gb:preference";

export function writePreference(key: string, value: string, options: { silent?: boolean } = {}): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Stockage indisponible (navigation privée) : le réglage s'applique pour la session en cours.
  }
  if (!options.silent && typeof window !== "undefined") window.dispatchEvent(new CustomEvent(PREFERENCE_EVENT));
}

export function resolveTheme(pref: ThemePreference): "light" | "dark" {
  if (pref !== "system") return pref;
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyTheme(pref: ThemePreference): void {
  document.documentElement.setAttribute("data-theme", resolveTheme(pref));
}

export function applyMotion(pref: MotionPreference): void {
  if (pref === "reduced") document.documentElement.setAttribute("data-motion", "reduced");
  else document.documentElement.removeAttribute("data-motion");
}

export function applyComfort(pref: ComfortPreference): void {
  if (pref === "large") document.documentElement.setAttribute("data-comfort", "large");
  else document.documentElement.removeAttribute("data-comfort");
}
