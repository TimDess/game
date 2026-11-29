"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Médias du jeu (voir docs/PHASE_0_CADRAGE.md §17). Chaque source dit ce qu'elle sait faire, pour que
 * le moteur ne propose jamais un média qui dévoilerait la réponse ou poserait un problème de droits.
 *
 * - « local » : sons libres de droits servis par l'application (domaine public, CC0, CC BY) ;
 * - « dj » : l'organisateur joue le morceau depuis SA propre application ; nous ne diffusons rien ;
 * - « youtube-search » : après la réponse seulement, un lien vers la recherche du clip sur YouTube.
 */
export interface MediaProvider {
  id: "local" | "dj" | "youtube-search";
  /** La lecture peut-elle dévoiler la réponse (titre affiché, nom de fichier…) ? */
  revealsMetadata: boolean;
  offlineCapable: boolean;
  license: string;
}

export const MEDIA_PROVIDERS: Record<MediaProvider["id"], MediaProvider> = {
  local: { id: "local", revealsMetadata: false, offlineCapable: true, license: "Domaine public, CC0 ou CC BY (crédits dans la bibliothèque)" },
  dj: { id: "dj", revealsMetadata: true, offlineCapable: true, license: "Abonnement personnel de l'organisateur ; rien n'est diffusé par l'application" },
  "youtube-search": { id: "youtube-search", revealsMetadata: true, offlineCapable: false, license: "Lien vers YouTube, après la réponse uniquement" },
};

export function youtubeSearchUrl(title: string, artist: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} ${artist}`)}`;
}

/** Lecture d'un son court (déclenchée par un geste : obligatoire sur iPhone). */
export function useSound(src: string | null) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!src) return;
    const el = new Audio(src);
    el.preload = "auto";
    el.addEventListener("ended", () => setPlaying(false));
    el.addEventListener("pause", () => setPlaying(false));
    el.addEventListener("play", () => setPlaying(true));
    el.addEventListener("error", () => setFailed(true));
    audio.current = el;
    return () => {
      el.pause();
      audio.current = null;
    };
  }, [src]);

  const play = useCallback(() => {
    const el = audio.current;
    if (!el) return;
    el.currentTime = 0;
    void el.play().catch(() => setFailed(true));
  }, []);
  const stop = useCallback(() => audio.current?.pause(), []);
  return { play, stop, playing, failed };
}
