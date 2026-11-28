import type { AnswerState } from "@/engine/mechanics/answer/reducer";
import type { Player } from "@/engine/core/types";

/**
 * Persistance de la partie locale en cours (sessionStorage) : si la page est rechargée
 * ou le téléphone verrouillé, on reprend là où on en était. Rien n'est envoyé sur Internet.
 */
export interface PartySettings {
  questionsPerPlayer: 2 | 3 | 5;
  timerSeconds: number | null;
}

export interface StoredParty {
  v: 1;
  stage: "setup" | "playing";
  setupStep: 0 | 1;
  players: Player[];
  settings: PartySettings;
  game: AnswerState | null;
}

const PARTY_KEY = "gb.localParty.v1";
const RECENT_KEY = "gb.recentQuiz.v1";
const RECENT_MAX = 60;

export function loadParty(): StoredParty | null {
  try {
    const raw = sessionStorage.getItem(PARTY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredParty;
    if (parsed?.v !== 1 || !Array.isArray(parsed.players)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveParty(party: StoredParty): void {
  try {
    sessionStorage.setItem(PARTY_KEY, JSON.stringify(party));
  } catch {
    // Stockage indisponible : la partie continue, sans reprise possible après rechargement.
  }
}

export function clearParty(): void {
  try {
    sessionStorage.removeItem(PARTY_KEY);
  } catch {
    /* ignoré */
  }
}

/** Questions vues récemment sur cet appareil, pour éviter les répétitions d'une partie à l'autre. */
export function loadRecentIds(): Set<string> {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const ids = raw ? (JSON.parse(raw) as unknown) : [];
    return new Set(Array.isArray(ids) ? ids.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function rememberIds(ids: readonly string[]): void {
  try {
    const current = Array.from(loadRecentIds()).filter((id) => !ids.includes(id));
    localStorage.setItem(RECENT_KEY, JSON.stringify([...current, ...ids].slice(-RECENT_MAX)));
  } catch {
    /* ignoré */
  }
}
