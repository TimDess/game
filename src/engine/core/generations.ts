import { AGE_BANDS, type AgeBandId, type Player } from "./types";

/**
 * Références générationnelles. L'âge sert à estimer les décennies où un joueur a grandi
 * (environ de 8 à 20 ans), jamais à juger ce qu'il connaît.
 */

export const DECADE_LIST = ["1960s", "1970s", "1980s", "1990s", "2000s", "2010s", "2020s"] as const;
export type DecadeId = (typeof DECADE_LIST)[number];

/** Universel : références partagées · Équilibré : chaque génération représentée · Croisé : faire découvrir celles des autres. */
export type GenerationStrategy = "universal" | "balanced" | "crossed";

/** Année de référence pour les calculs (injectable dans les tests). */
export const REFERENCE_YEAR = 2026;

function decadeOf(year: number): DecadeId | null {
  const d = `${Math.floor(year / 10) * 10}s`;
  return (DECADE_LIST as readonly string[]).includes(d) ? (d as DecadeId) : null;
}

/** Décennies de jeunesse d'une tranche d'âge (8 à 20 ans). Vide si l'âge est inconnu. */
export function youthDecades(band: AgeBandId | undefined, year = REFERENCE_YEAR): DecadeId[] {
  if (!band) return [];
  const b = AGE_BANDS.find((x) => x.id === band);
  if (!b) return [];
  const mid = Math.min((b.min + b.max) / 2, 80);
  const birth = year - mid;
  const out = new Set<DecadeId>();
  for (let age = 8; age <= 20; age += 4) {
    const d = decadeOf(birth + age);
    if (d) out.add(d);
  }
  return Array.from(out);
}

/** Décennies représentées autour de la table. */
export function tableDecades(players: readonly Player[], year = REFERENCE_YEAR): DecadeId[] {
  const out = new Set<DecadeId>();
  players.forEach((p) => youthDecades(p.ageBand, year).forEach((d) => out.add(d)));
  return DECADE_LIST.filter((d) => out.has(d));
}

/**
 * Pénalité (plus c'est bas, mieux c'est) selon la stratégie, pour un contenu destiné à un joueur.
 * - universal : préfère les contenus sans époque marquée.
 * - balanced : préfère les décennies de la table encore peu servies dans la manche.
 * - crossed : préfère les décennies des AUTRES générations de la table que celle du joueur.
 */
export function generationPenalty(
  itemDecades: readonly string[] | undefined,
  player: Player,
  strategy: GenerationStrategy,
  context: { table: readonly DecadeId[]; served: ReadonlyMap<string, number> },
): number {
  const decades = itemDecades ?? [];
  if (strategy === "universal") return decades.length === 0 ? 0 : 6;
  if (decades.length === 0) return 3;
  const own = youthDecades(player.ageBand);
  const onTable = decades.filter((d) => context.table.includes(d as DecadeId));
  if (strategy === "crossed") {
    if (own.length === 0) return onTable.length > 0 ? 1 : 4;
    const others = onTable.filter((d) => !own.includes(d as DecadeId));
    return others.length > 0 ? 0 : onTable.length > 0 ? 4 : 5;
  }
  // balanced
  if (onTable.length === 0) return 5;
  const leastServed = Math.min(...onTable.map((d) => context.served.get(d) ?? 0));
  return leastServed * 3;
}
