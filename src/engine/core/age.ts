import { AGE_BANDS, type AgeBandId, type Player } from "./types";

/**
 * Âge retenu pour un joueur qui n'a pas indiqué sa tranche.
 * On reste prudent : on considère un enfant, et on se limite aux contenus familiaux.
 */
export const UNKNOWN_AGE_ASSUMPTION = 8;

export function bandMinAge(band: AgeBandId | undefined): number {
  if (!band) return UNKNOWN_AGE_ASSUMPTION;
  const found = AGE_BANDS.find((b) => b.id === band);
  return found ? found.min : UNKNOWN_AGE_ASSUMPTION;
}

export type ContentRating = "family" | "teen" | "adult";

export interface AudienceProfile {
  /** Âge minimal à respecter pour tout le groupe. */
  youngestAge: number;
  /** Classification maximale autorisée. */
  maxRating: ContentRating;
  /** Au moins un âge n'est pas renseigné. */
  hasUnknownAge: boolean;
}

/**
 * Profil d'audience d'une tablée. L'âge sert seulement à respecter l'âge minimal
 * recommandé d'un contenu, jamais à juger des connaissances de quelqu'un.
 */
export function audienceOf(players: readonly Player[]): AudienceProfile {
  if (players.length === 0) {
    return { youngestAge: UNKNOWN_AGE_ASSUMPTION, maxRating: "family", hasUnknownAge: true };
  }
  const hasUnknownAge = players.some((p) => !p.ageBand);
  const youngestAge = Math.min(...players.map((p) => bandMinAge(p.ageBand)));
  let maxRating: ContentRating = "family";
  // Le contenu adulte (After Dark) n'est jamais déduit automatiquement : il demande
  // une activation explicite et un consentement de chacun (phase ultérieure).
  if (!hasUnknownAge && youngestAge >= 15) maxRating = "teen";
  return { youngestAge, maxRating, hasUnknownAge };
}

const RATING_ORDER: Record<ContentRating, number> = { family: 0, teen: 1, adult: 2 };

export function isRatingAllowed(rating: ContentRating, max: ContentRating): boolean {
  return RATING_ORDER[rating] <= RATING_ORDER[max];
}
