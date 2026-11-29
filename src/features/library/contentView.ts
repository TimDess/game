import { t } from "@/i18n";
import {
  allSongItems,
  allSoundItems,
  allChronoSets,
  allPollItems,
  allEstimateItems,
  allImpostorPairs,
  allPerformCards,
  allQuizItems,
  allRevealItems,
  allStatementItems,
} from "@/content";
import {
  songPackSchema,
  soundPackSchema,
  chronoPackSchema,
  pollPackSchema,
  estimatePackSchema,
  impostorPackSchema,
  performPackSchema,
  quizPackSchema,
  revealPackSchema,
  statementPackSchema,
} from "@/content/schema";
import type { GameId } from "@/engine/core/types";

/** Vue unifiée d'un contenu, quel que soit le jeu, pour la relecture. */
export interface ContentView {
  id: string;
  game: GameId;
  category: string;
  difficulty: number;
  minAge: number;
  decades: string[];
  title: string;
  answer: string;
  details: string[];
  explanation?: string;
  sourceUrl?: string;
  sourceLabel?: string;
  status: string;
}

const src = (s?: { label: string; url: string }[]) => ({ sourceUrl: s?.[0]?.url, sourceLabel: s?.[0]?.label });

export function allContentViews(): ContentView[] {
  return [
    ...allQuizItems().map((i) => ({
      id: i.id, game: "quiz" as const, category: i.category, difficulty: i.difficulty, minAge: i.minAge, decades: i.decades ?? [],
      title: i.prompt, answer: i.options[i.answerIndex], details: i.options.filter((_, k) => k !== i.answerIndex).map((o) => t.library.decoy(o)),
      explanation: i.explanation, status: i.review.status, ...src(i.sources),
    })),
    ...allStatementItems().map((i) => ({
      id: i.id, game: "info-intox" as const, category: i.category, difficulty: i.difficulty, minAge: i.minAge, decades: i.decades ?? [],
      title: i.statement, answer: i.isTrue ? t.library.trueAnswer : t.library.falseAnswer, details: [], explanation: i.explanation, status: i.review.status, ...src(i.sources),
    })),
    ...allEstimateItems().map((i) => ({
      id: i.id, game: "juste-chiffre" as const, category: i.category, difficulty: i.difficulty, minAge: i.minAge, decades: i.decades ?? [],
      title: i.prompt, answer: `${i.answer} ${i.unit}`, details: [t.library.bounds(i.min, i.max), ...(i.referenceDate ? [t.library.reference(i.referenceDate)] : [])],
      explanation: i.explanation, status: i.review.status, ...src(i.sources),
    })),
    ...allRevealItems().map((i) => ({
      id: i.id, game: "qui-suis-je" as const, category: i.category, difficulty: i.difficulty, minAge: i.minAge, decades: i.decades ?? [],
      title: i.clues.join(" · "), answer: i.answer, details: [], status: i.review.status, ...src(i.sources),
    })),
    ...allPerformCards().map((i) => ({
      id: i.id, game: "fais-le-deviner" as const, category: i.category, difficulty: i.difficulty, minAge: i.minAge, decades: i.decades ?? [],
      title: i.word, answer: i.word, details: [t.library.forbidden(i.forbidden), i.mimable ? t.library.mimable : t.library.notMimable], status: i.review.status,
    })),
    ...allImpostorPairs().map((i) => ({
      id: i.id, game: "imposteur" as const, category: i.category, difficulty: i.difficulty, minAge: i.minAge, decades: i.decades ?? [],
      title: `${i.word} / ${i.closeWord}`, answer: i.word, details: [t.library.closeWord(i.closeWord)], status: i.review.status,
    })),
    ...allChronoSets().map((i) => ({
      id: i.id, game: "chronologie" as const, category: i.category, difficulty: i.difficulty, minAge: i.minAge, decades: i.decades ?? [],
      title: i.prompt, answer: i.events.map((e) => `${e.label} (${e.year})`).join(" → "), details: [], explanation: i.explanation,
      status: i.review.status, ...src(i.sources),
    })),
    ...allPollItems().map((i) => ({
      id: i.id, game: "la-majorite" as const, category: i.category, difficulty: i.difficulty, minAge: i.minAge, decades: i.decades ?? [],
      title: i.prompt, answer: t.library.noRightAnswer, details: [t.library.choices(i.options)], status: i.review.status,
    })),
    ...allSongItems().map((i) => ({
      id: i.id, game: "blind-test" as const, category: i.category, difficulty: i.difficulty, minAge: i.minAge, decades: i.decades ?? [],
      title: `${i.title} · ${i.artist}`, answer: String(i.year), details: [], status: i.review.status, ...src(i.sources),
    })),
    ...allSoundItems().map((i) => ({
      id: i.id, game: "reconnais-le-son" as const, category: i.category, difficulty: i.difficulty, minAge: i.minAge, decades: i.decades ?? [],
      title: i.options.join(" / "), answer: i.options[i.answerIndex], details: [t.sound.credit(i.credit.author, i.credit.license)], status: i.review.status,
      sourceUrl: i.credit.sourceUrl, sourceLabel: "Wikimedia Commons",
    })),
  ];
}

const PACK_SCHEMAS = {
  quiz: quizPackSchema,
  "info-intox": statementPackSchema,
  "juste-chiffre": estimatePackSchema,
  "qui-suis-je": revealPackSchema,
  "fais-le-deviner": performPackSchema,
  imposteur: impostorPackSchema,
  chronologie: chronoPackSchema,
  "la-majorite": pollPackSchema,
  "blind-test": songPackSchema,
  "reconnais-le-son": soundPackSchema,
} as const;

export type ImportCheck =
  | { ok: true; game: GameId; count: number; duplicates: string[] }
  | { ok: false; errors: string[] };

interface PackItem {
  id: string;
  game: GameId;
  category: string;
  difficulty: number;
  minAge: number;
  rating: string;
  decades?: string[];
  scope: string;
}

/** Valide un pack (JSON) avec le schéma de son jeu. Utilisé par la vérification et par l'import serveur. */
export function validatePack(raw: string): { ok: true; game: GameId; items: PackItem[] } | { ok: false; errors: string[] } {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch (e) {
    return { ok: false, errors: [t.library.importUnreadable((e as Error).message)] };
  }
  const items = (data as { items?: { game?: string }[] })?.items;
  const game = Array.isArray(items) ? items[0]?.game : undefined;
  if (!game || !(game in PACK_SCHEMAS)) return { ok: false, errors: [t.library.importShape] };
  const result = PACK_SCHEMAS[game as keyof typeof PACK_SCHEMAS].safeParse(data);
  if (!result.success) {
    return {
      ok: false,
      errors: result.error.issues.slice(0, 12).map((i) => `${i.path.length ? i.path.join(".") : "(racine)"} : ${i.message}`),
    };
  }
  return { ok: true, game: game as GameId, items: result.data.items as PackItem[] };
}

/**
 * Vérifie un pack (JSON) avant import : format, champs obligatoires, sources, réponses,
 * et doublons avec la bibliothèque existante. Rien n'est enregistré.
 */
export function checkImport(raw: string): ImportCheck {
  const result = validatePack(raw);
  if (!result.ok) return result;
  const existing = new Set(allContentViews().map((v) => v.id));
  const ids = result.items.map((i) => i.id);
  return { ok: true, game: result.game, count: ids.length, duplicates: ids.filter((id) => existing.has(id)) };
}
