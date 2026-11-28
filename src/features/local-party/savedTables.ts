import { AVATAR_COLORS, AVATAR_SHAPES, AGE_BANDS, type Player } from "@/engine/core/types";
import type { PartySettings } from "@/games/party";

/**
 * Tablées favorites (« Noël chez mamie », « Les potes du vendredi ») : joueurs et réglages
 * enregistrés sur cet appareil uniquement. Aucune donnée n'est envoyée sur Internet.
 */
export interface SavedTable {
  id: string;
  name: string;
  players: Player[];
  settings: PartySettings;
  savedAt: number;
}

const KEY = "gb.savedTables.v1";
export const MAX_SAVED_TABLES = 12;
export const MAX_TABLE_NAME = 32;

const isPlayer = (p: unknown): p is Player => {
  if (!p || typeof p !== "object") return false;
  const x = p as Player;
  return (
    typeof x.id === "string" &&
    typeof x.name === "string" &&
    !!x.avatar &&
    (AVATAR_SHAPES as readonly string[]).includes(x.avatar.shape) &&
    (AVATAR_COLORS as readonly string[]).includes(x.avatar.color) &&
    (x.ageBand === undefined || AGE_BANDS.some((b) => b.id === x.ageBand))
  );
};

/** Lecture défensive : une entrée abîmée est ignorée plutôt que de casser l'écran. */
export function parseSavedTables(raw: string | null): SavedTable[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw) as unknown;
    if (!Array.isArray(data)) return [];
    return data.filter(
      (t): t is SavedTable =>
        !!t && typeof t.id === "string" && typeof t.name === "string" && Array.isArray(t.players) && t.players.every(isPlayer) && !!t.settings,
    );
  } catch {
    return [];
  }
}

export function loadSavedTables(): SavedTable[] {
  try {
    return parseSavedTables(localStorage.getItem(KEY));
  } catch {
    return [];
  }
}

function write(tables: SavedTable[]): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(tables));
    return true;
  } catch {
    return false;
  }
}

/** Enregistre (ou remplace, à nom identique) une tablée. Renvoie la liste à jour, ou null en cas d'échec. */
export function saveTable(name: string, players: Player[], settings: PartySettings, now = Date.now()): SavedTable[] | null {
  const clean = name.replace(/\s+/g, " ").trim().slice(0, MAX_TABLE_NAME);
  if (!clean || players.length === 0) return null;
  const others = loadSavedTables().filter((t) => t.name.toLowerCase() !== clean.toLowerCase());
  const next = [{ id: `t-${now.toString(36)}`, name: clean, players, settings, savedAt: now }, ...others].slice(0, MAX_SAVED_TABLES);
  return write(next) ? next : null;
}

export function deleteTable(id: string): SavedTable[] {
  const next = loadSavedTables().filter((t) => t.id !== id);
  write(next);
  return next;
}
