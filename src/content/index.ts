import starterQuiz from "./packs/starter-quiz.json";
import { quizPackSchema, type QuizItem, type QuizPack } from "./schema";

/**
 * Packs embarqués dans l'application (Phase 1 : pas encore de base de données).
 * Chaque pack est validé au chargement : un contenu invalide fait échouer le build et les tests.
 */
export const STARTER_QUIZ_PACK: QuizPack = quizPackSchema.parse(starterQuiz);

export function allQuizItems(): QuizItem[] {
  return STARTER_QUIZ_PACK.items.filter((i) => i.review.status !== "archived");
}
