import type { Avatar } from "@/engine/core/types";

/** Tranches d'âge proposées à l'inscription (comptes réservés aux 15 ans et plus). */
export const ACCOUNT_AGE_BANDS = ["15-17", "18-25", "26-40", "41-55", "56-70", "71+"] as const;
export type AccountAgeBand = (typeof ACCOUNT_AGE_BANDS)[number];

export interface Profile {
  id: string;
  display_name: string;
  avatar: Avatar;
  age_band: AccountAgeBand;
  role: "player" | "admin";
}

export interface HistoryEntry {
  id: string;
  played_at: string;
  mode: string;
  format: string;
  participation: "solo" | "teams" | "coop";
  rounds: number;
  summary: HistorySummary;
}

export interface HistorySummary {
  players: { name: string; avatar: Avatar; total: number }[];
  games: string[];
  winners: string[];
}

export type AccountState =
  | { status: "disabled" }
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "signed-in"; userId: string; email: string | null; profile: Profile | null };
