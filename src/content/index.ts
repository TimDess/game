import starterChrono from "./packs/starter-chronologie.json";
import starterPoll from "./packs/starter-la-majorite.json";
import starterPerform from "./packs/starter-fais-le-deviner.json";
import starterImpostor from "./packs/starter-imposteur.json";
import starterEstimates from "./packs/starter-juste-chiffre.json";
import starterStatements from "./packs/starter-info-intox.json";
import starterReveal from "./packs/starter-qui-suis-je.json";
import starterQuiz from "./packs/starter-quiz.json";
import {
  chronoPackSchema,
  pollPackSchema,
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

const active = <T extends { review: { status: string } }>(items: T[]) => items.filter((i) => i.review.status !== "archived");

export const allQuizItems = (): QuizItem[] => active(STARTER_QUIZ_PACK.items);
export const allStatementItems = (): StatementItem[] => active(STARTER_STATEMENT_PACK.items);
export const allEstimateItems = (): EstimateItem[] => active(STARTER_ESTIMATE_PACK.items);
export const allRevealItems = (): RevealItem[] => active(STARTER_REVEAL_PACK.items as RevealItem[]);
export const allPerformCards = (): PerformCard[] => active(STARTER_PERFORM_PACK.items as PerformCard[]);
export const allImpostorPairs = (): ImpostorPair[] => active(STARTER_IMPOSTOR_PACK.items as ImpostorPair[]);
export const allChronoSets = (): ChronoSet[] => active(STARTER_CHRONO_PACK.items as ChronoSet[]);
export const allPollItems = (): PollItem[] => active(STARTER_POLL_PACK.items as PollItem[]);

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
  ];
  const counts: Record<string, number> = {};
  all.forEach((i) => (counts[i.category] = (counts[i.category] ?? 0) + 1));
  return counts;
}
