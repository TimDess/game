import starterEstimates from "./packs/starter-juste-chiffre.json";
import starterStatements from "./packs/starter-info-intox.json";
import starterQuiz from "./packs/starter-quiz.json";
import { estimatePackSchema, quizPackSchema, statementPackSchema, type EstimateItem, type QuizItem, type QuizPack, type StatementItem } from "./schema";

/**
 * Packs embarqués dans l'application (pas encore de base de données).
 * Chaque pack est validé au chargement : un contenu invalide fait échouer le build et les tests.
 */
export const STARTER_QUIZ_PACK: QuizPack = quizPackSchema.parse(starterQuiz);
export const STARTER_STATEMENT_PACK = statementPackSchema.parse(starterStatements);
export const STARTER_ESTIMATE_PACK = estimatePackSchema.parse(starterEstimates);

const active = <T extends { review: { status: string } }>(items: T[]) => items.filter((i) => i.review.status !== "archived");

export const allQuizItems = (): QuizItem[] => active(STARTER_QUIZ_PACK.items);
export const allStatementItems = (): StatementItem[] => active(STARTER_STATEMENT_PACK.items);
export const allEstimateItems = (): EstimateItem[] => active(STARTER_ESTIMATE_PACK.items);
