import type { GameId, PlayerId } from "@/engine/core/types";
import type { PartyState } from "./party";

/**
 * Distinctions de fin de partie, fondées uniquement sur les scores réellement obtenus.
 * Une distinction n'est attribuée que s'il y a un meilleur joueur unique.
 */
export interface PartyAward {
  id: string;
  title: string;
  playerId: PlayerId;
  detail: string;
}

const TITLES: Record<GameId, string> = {
  quiz: "Tête bien pleine",
  "info-intox": "Détecteur d'intox",
  "juste-chiffre": "Le compas dans l'œil",
  "qui-suis-je": "Le flair",
  "fais-le-deviner": "Le comédien",
  imposteur: "Le stratège",
  chronologie: "La mémoire du temps",
  "la-majorite": "Dans l'air du temps",
};

export function computePartyAwards(state: PartyState): PartyAward[] {
  const awards: PartyAward[] = [];
  const games = Array.from(new Set(state.history.map((h) => h.gameId)));
  for (const gameId of games) {
    const rounds = state.history.filter((h) => h.gameId === gameId);
    const averages = state.players.map((p) => ({
      id: p.id,
      avg: Math.round(rounds.reduce((sum, r) => sum + (r.normalized[p.id] ?? 0), 0) / rounds.length),
    }));
    const best = Math.max(...averages.map((a) => a.avg));
    const leaders = averages.filter((a) => a.avg === best);
    if (best > 0 && leaders.length === 1) {
      const label = rounds.length > 1 ? `${best} % de réussite sur ${rounds.length} manches` : `${best} % de réussite`;
      awards.push({ id: `best-${gameId}`, title: TITLES[gameId], playerId: leaders[0].id, detail: label });
    }
  }
  // Sans faute : 100 % à chaque manche (au moins 2 manches jouées).
  if (state.history.length >= 2) {
    state.players
      .filter((p) => state.history.every((h) => h.normalized[p.id] === 100))
      .forEach((p) => awards.push({ id: `flawless-${p.id}`, title: "Sans faute", playerId: p.id, detail: `${state.history.length} manches parfaites` }));
  }
  return awards;
}

/** Nombre de manches remportées (meilleur score de la manche, ex æquo compris). */
export function roundsWon(state: PartyState, playerId: PlayerId): number {
  return state.history.filter((h) => {
    const best = Math.max(...Object.values(h.normalized));
    return best > 0 && h.normalized[playerId] === best;
  }).length;
}
