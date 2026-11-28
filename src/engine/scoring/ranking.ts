import type { Player, PlayerId } from "../core/types";

export interface RankedPlayer {
  player: Player;
  score: number;
  /** Rang « compétition » : deux ex æquo partagent le rang, le suivant saute (1, 1, 3). */
  rank: number;
  tied: boolean;
}

/** Classement final. À score égal, l'ordre d'inscription est conservé (stable). */
export function rankPlayers(players: readonly Player[], scores: Record<PlayerId, number>): RankedPlayer[] {
  const sorted = players
    .map((player, index) => ({ player, index, score: scores[player.id] ?? 0 }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  return sorted.map((entry) => {
    const firstWithScore = sorted.findIndex((e) => e.score === entry.score);
    const tied = sorted.filter((e) => e.score === entry.score).length > 1;
    return { player: entry.player, score: entry.score, rank: firstWithScore + 1, tied };
  });
}

/** Vainqueurs (plusieurs en cas d'égalité en tête). */
export function winners(ranking: readonly RankedPlayer[]): RankedPlayer[] {
  return ranking.filter((r) => r.rank === 1);
}
