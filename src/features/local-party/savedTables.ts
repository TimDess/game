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
/** Événement émis quand le joueur enregistre ou supprime une tablée (la synchronisation du compte l'écoute). */
export const SAVED_TABLES_EVENT = "gb:saved-tables";
export type SavedTablesChange = { type: "save"; table: SavedTable } | { type: "delete"; table: SavedTable };

function emit(change: SavedTablesChange) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent<SavedTablesChange>(SAVED_TABLES_EVENT, { detail: change }));
}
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
  const table: SavedTable = { id: `t-${now.toString(36)}`, name: clean, players, settings, savedAt: now };
  const next = [table, ...others].slice(0, MAX_SAVED_TABLES);
  if (!write(next)) return null;
  emit({ type: "save", table });
  return next;
}

export function deleteTable(id: string): SavedTable[] {
  const all = loadSavedTables();
  const removed = all.find((t) => t.id === id);
  const next = all.filter((t) => t.id !== id);
  write(next);
  if (removed) emit({ type: "delete", table: removed });
  return next;
}

/** Remplace la liste locale sans émettre d'événement (utilisé par la synchronisation du compte). */
export function replaceSavedTables(tables: SavedTable[]): void {
  write(tables.slice(0, MAX_SAVED_TABLES));
}

/**
 * Fusionne tablées locales et tablées du compte : une tablée par nom (insensible à la casse),
 * la plus récente l'emporte, 12 au maximum. Fonction pure, testée.
 */
export function mergeSavedTables(local: SavedTable[], remote: SavedTable[]): SavedTable[] {
  const byName = new Map<string, SavedTable>();
  for (const table of [...remote, ...local]) {
    const key = table.name.trim().toLowerCase();
    const current = byName.get(key);
    if (!current || table.savedAt > current.savedAt) byName.set(key, table);
  }
  return Array.from(byName.values())
    .sort((a, b) => b.savedAt - a.savedAt)
    .slice(0, MAX_SAVED_TABLES);
}
