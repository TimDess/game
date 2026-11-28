"use client";

import { useEffect, useState } from "react";

/**
 * Horloge d'affichage : ne tourne que lorsqu'un chrono est actif.
 * L'état du jeu ne stocke qu'une échéance ; on ne met rien à jour « chaque seconde ».
 */
export function useNow(active: boolean, intervalMs = 200): number {
  // 0 au rendu initial (pas d'heure pendant le pré-rendu), mise à jour dès le montage.
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!active) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);
  return now;
}
