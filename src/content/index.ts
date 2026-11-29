import starterChrono from "./packs/starter-chronologie.json";
import starterSongs from "./packs/starter-blind-test.json";
import starterSounds from "./packs/starter-sons.json";
import starterPoll from "./packs/starter-la-majorite.json";
import starterPerform from "./packs/starter-fais-le-deviner.json";
import starterImpostor from "./packs/starter-imposteur.json";
import starterEstimates from "./packs/starter-juste-chiffre.json";
import starterStatements from "./packs/starter-info-intox.json";
import starterReveal from "./packs/starter-qui-suis-je.json";
import starterQuiz from "./packs/starter-quiz.json";
import type { ZodType } from "zod";
import {
  chronoSetSchema,
  estimateItemSchema,
  impostorPairSchema,
  performCardSchema,
  pollItemSchema,
  quizItemSchema,
  revealItemSchema,
  statementItemSchema,
  chronoPackSchema,
  pollPackSchema,
  songPackSchema,
  soundPackSchema,
  songItemSchema,
  soundItemSchema,
  type SongItem,
  type SoundItem,
  type ChronoSet,
  type PollItem,
  estimatePackSchema,
  impostorPackSchema,
  performPackSchema,
  quizPackSchema,
  revealPackSchema,
  statementPackSchema,
  type EstimateItem,
  type ImpostorPair,
  type PerformCard,
  type QuizItem,
  type QuizPack,
  type RevealItem,
  type StatementItem,
} from "./schema";

/**
 * Packs embarqués dans l'application (pas encore de base de données).
 * Chaque pack est validé au chargement : un contenu invalide fait échouer le build et les tests.
 */
export const STARTER_QUIZ_PACK: QuizPack = quizPackSchema.parse(starterQuiz);
export const STARTER_STATEMENT_PACK = statementPackSchema.parse(starterStatements);
export const STARTER_ESTIMATE_PACK = estimatePackSchema.parse(starterEstimates);
export const STARTER_REVEAL_PACK = revealPackSchema.parse(starterReveal);
export const STARTER_PERFORM_PACK = performPackSchema.parse(starterPerform);
export const STARTER_IMPOSTOR_PACK = impostorPackSchema.parse(starterImpostor);
export const STARTER_CHRONO_PACK = chronoPackSchema.parse(starterChrono);
export const STARTER_POLL_PACK = pollPackSchema.parse(starterPoll);
export const STARTER_SONG_PACK = songPackSchema.parse(starterSongs);
export const STARTER_SOUND_PACK = soundPackSchema.parse(starterSounds);

const active = <T extends { review: { status: string } }>(items: T[]) => items.filter((i) => i.review.status !== "archived");

/*
 * Contenus publiés depuis la base (administration), ajoutés aux packs embarqués.
 * Chaque contenu est revalidé avec le schéma de son jeu : un contenu invalide est ignoré.
 */
const ITEM_SCHEMAS: Record<string, ZodType> = {
  quiz: quizItemSchema,
  "info-intox": statementItemSchema,
  "juste-chiffre": estimateItemSchema,
  "qui-suis-je": revealItemSchema,
  "fais-le-deviner": performCardSchema,
  imposteur: impostorPairSchema,
  chronologie: chronoSetSchema,
  "la-majorite": pollItemSchema,
  "blind-test": songItemSchema,
  "reconnais-le-son": soundItemSchema,
};
const extra: Record<string, { id: string; review: { status: string } }[]> = {};

/** Ajoute des contenus publiés (payloads venant de la base). Renvoie le nombre de contenus retenus. */
export function registerPublishedContent(payloads: unknown[]): number {
  const known = new Set(allContentIds());
  let added = 0;
  for (const raw of payloads) {
    const game = (raw as { game?: string } | null)?.game;
    const schema = game ? ITEM_SCHEMAS[game] : undefined;
    if (!schema) continue;
    const parsed = schema.safeParse(raw);
    if (!parsed.success) continue;
    const item = { ...(parsed.data as { id: string; review: { status: string; verifiedAt?: string } }) };
    if (known.has(item.id)) continue;
    item.review = { ...item.review, status: "published" };
    (extra[game!] ??= []).push(item);
    known.add(item.id);
    added++;
  }
  return added;
}
const withExtra = <T,>(game: string, items: T[]): T[] => [...items, ...((extra[game] ?? []) as T[])];

export const allQuizItems = (): QuizItem[] => active(withExtra("quiz", STARTER_QUIZ_PACK.items));
export const allStatementItems = (): StatementItem[] => active(withExtra("info-intox", STARTER_STATEMENT_PACK.items));
export const allEstimateItems = (): EstimateItem[] => active(withExtra("juste-chiffre", STARTER_ESTIMATE_PACK.items));
export const allRevealItems = (): RevealItem[] => active(withExtra("qui-suis-je", STARTER_REVEAL_PACK.items as RevealItem[]));
export const allPerformCards = (): PerformCard[] => active(withExtra("fais-le-deviner", STARTER_PERFORM_PACK.items as PerformCard[]));
export const allImpostorPairs = (): ImpostorPair[] => active(withExtra("imposteur", STARTER_IMPOSTOR_PACK.items as ImpostorPair[]));
export const allChronoSets = (): ChronoSet[] => active(withExtra("chronologie", STARTER_CHRONO_PACK.items as ChronoSet[]));
export const allPollItems = (): PollItem[] => active(withExtra("la-majorite", STARTER_POLL_PACK.items as PollItem[]));
export const allSongItems = (): SongItem[] => active(withExtra("blind-test", STARTER_SONG_PACK.items as SongItem[]));
export const allSoundItems = (): SoundItem[] => active(withExtra("reconnais-le-son", STARTER_SOUND_PACK.items as SoundItem[]));

function allContentIds(): string[] {
  return [
    STARTER_QUIZ_PACK, STARTER_STATEMENT_PACK, STARTER_ESTIMATE_PACK, STARTER_REVEAL_PACK,
    STARTER_PERFORM_PACK, STARTER_IMPOSTOR_PACK, STARTER_CHRONO_PACK, STARTER_POLL_PACK, STARTER_SONG_PACK, STARTER_SOUND_PACK,
  ].flatMap((p) => p.items.map((i) => i.id)).concat(Object.values(extra).flat().map((i) => i.id));
}

/** Nombre de contenus par catégorie, tous jeux confondus (pour n'afficher que les thèmes disponibles). */
export function contentCountByCategory(): Record<string, number> {
  const all: { category: string }[] = [
    ...allQuizItems(),
    ...allStatementItems(),
    ...allEstimateItems(),
    ...allRevealItems(),
    ...allPerformCards(),
    ...allImpostorPairs(),
    ...allChronoSets(),
    ...allPollItems(),
    ...allSongItems(),
    ...allSoundItems(),
  ];
  const counts: Record<string, number> = {};
  all.forEach((i) => (counts[i.category] = (counts[i.category] ?? 0) + 1));
  return counts;
}
