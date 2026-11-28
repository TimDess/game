"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  applyComfort,
  applyMotion,
  applyTheme,
  readPreference,
  STORAGE_KEYS,
  writePreference,
  type ComfortPreference,
  type MotionPreference,
  type ThemePreference,
} from "./preferences";

const THEMES: ThemePreference[] = ["light", "dark", "system"];
const MOTIONS: MotionPreference[] = ["full", "reduced"];
const COMFORTS: ComfortPreference[] = ["normal", "large"];

/** Thème réellement affiché (lu sur <html>), pour les icônes et libellés. */
function subscribeTheme(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}
export function useResolvedTheme(): "light" | "dark" {
  return useSyncExternalStore(
    subscribeTheme,
    () => (document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light"),
    () => "light",
  );
}

export function useThemePreference() {
  const [theme, setThemeState] = useState<ThemePreference>("system");

  useEffect(() => {
    // Lecture après montage : le rendu serveur ne connaît pas le stockage local.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setThemeState(readPreference(STORAGE_KEYS.theme, "system", THEMES));
  }, []);

  useEffect(() => {
    if (theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyTheme("system");
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [theme]);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
    writePreference(STORAGE_KEYS.theme, next);
    applyTheme(next);
  }, []);

  return { theme, setTheme };
}

export function useMotionPreference() {
  const [motion, setMotionState] = useState<MotionPreference>("full");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMotionState(readPreference(STORAGE_KEYS.motion, "full", MOTIONS));
  }, []);
  const setMotion = useCallback((next: MotionPreference) => {
    setMotionState(next);
    writePreference(STORAGE_KEYS.motion, next);
    applyMotion(next);
  }, []);
  return { motion, setMotion };
}

export function useComfortPreference() {
  const [comfort, setComfortState] = useState<ComfortPreference>("normal");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setComfortState(readPreference(STORAGE_KEYS.comfort, "normal", COMFORTS));
  }, []);
  const setComfort = useCallback((next: ComfortPreference) => {
    setComfortState(next);
    writePreference(STORAGE_KEYS.comfort, next);
    applyComfort(next);
  }, []);
  return { comfort, setComfort };
}
