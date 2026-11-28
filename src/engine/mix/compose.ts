import type { Rng } from "../core/rng";
import type { GameId, Support } from "../core/types";

/** Ce que le compositeur doit savoir d'un jeu. */
export interface MixCandidate {
  id: GameId;
  family: string;
  players: { min: number; max: number };
  supports: Record<Support, boolean>;
}

export type PartyFormat = "quick" | "standard" | "evening" | "free";

/** Nombre de manches par format ; « libre » = on s'arrête quand on veut. */
export const FORMAT_ROUNDS: Record<PartyFormat, number | null> = { quick: 3, standard: 6, evening: 10, free: null };

/** Contraintes dures : nombre de joueurs et support. Un jeu incompatible n'est jamais proposé. */
export function compatibleGames(candidates: readonly MixCandidate[], playerCount: number, support: Support): MixCandidate[] {
  return candidates.filter((c) => c.supports[support] && playerCount >= c.players.min && playerCount <= c.players.max);
}

/**
 * Choisit le jeu de la prochaine manche (Mix « roulant », manche par manche).
 * - jamais deux fois le même jeu de suite (s'il existe une alternative) ;
 * - priorité aux jeux les moins joués, puis aux familles les moins représentées ;
 * - tirage au hasard parmi les meilleurs, pour garder la surprise.
 */
export function pickNextGame(candidates: readonly MixCandidate[], history: readonly GameId[], rng: Rng): GameId | null {
  if (candidates.length === 0) return null;
  const last = history[history.length - 1];
  const pool = candidates.length > 1 ? candidates.filter((c) => c.id !== last) : candidates.slice();
  const playCount = (id: GameId) => history.filter((h) => h === id).length;
  const familyCount = (family: string) =>
    history.filter((h) => candidates.find((c) => c.id === h)?.family === family).length;
  const score = (c: MixCandidate) => playCount(c.id) * 10 + familyCount(c.family);
  const best = Math.min(...pool.map(score));
  const finalists = pool.filter((c) => score(c) === best);
  return finalists[rng.int(finalists.length)].id;
}
