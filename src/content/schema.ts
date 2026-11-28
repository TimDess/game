import { z } from "zod";
import { CATEGORY_IDS, DECADES } from "./categories";

/** Métadonnées communes à tous les contenus, quel que soit le jeu. */
export const contentBaseSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "identifiant en minuscules, chiffres et tirets"),
  language: z.literal("fr"),
  category: z.enum(CATEGORY_IDS),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  /** Âge minimal recommandé (indication, pas une mesure de connaissances). */
  minAge: z.number().int().min(0).max(18),
  rating: z.enum(["family", "teen", "adult"]),
  decades: z.array(z.enum(DECADES)).optional(),
  scope: z.enum(["fr", "international"]),
  explanation: z.string().min(1).max(280).optional(),
  sources: z.array(z.object({ label: z.string().min(1), url: z.url() })).optional(),
  review: z.object({
    status: z.enum(["draft", "review", "published", "archived"]),
    verifiedAt: z.iso.date().optional(),
  }),
});

/** Question à réponse unique (QCM ou vrai/faux), mécanique « answer ». */
export const quizItemSchema = contentBaseSchema
  .extend({
    game: z.literal("quiz"),
    kind: z.enum(["single", "truefalse"]),
    prompt: z.string().min(5).max(160),
    options: z.array(z.string().min(1).max(60)).min(2).max(4),
    answerIndex: z.number().int().min(0),
  })
  .superRefine((item, ctx) => {
    if (item.answerIndex >= item.options.length) {
      ctx.addIssue({ code: "custom", message: "answerIndex hors des options", path: ["answerIndex"] });
    }
    if (item.kind === "truefalse" && (item.options.length !== 2 || item.options[0] !== "Vrai" || item.options[1] !== "Faux")) {
      ctx.addIssue({ code: "custom", message: "un vrai/faux a exactement les options [Vrai, Faux]", path: ["options"] });
    }
    if (new Set(item.options).size !== item.options.length) {
      ctx.addIssue({ code: "custom", message: "options en double", path: ["options"] });
    }
    // Un fait doit être sourcé (règle éditoriale du projet).
    if (!item.sources || item.sources.length === 0) {
      ctx.addIssue({ code: "custom", message: "une question factuelle doit citer au moins une source", path: ["sources"] });
    }
  });

export type QuizItem = z.infer<typeof quizItemSchema>;

export const quizPackSchema = z.object({
  id: z.string(),
  title: z.string(),
  version: z.number().int().min(1),
  /** Statut éditorial du pack dans son ensemble. */
  status: z.enum(["draft", "review", "published"]),
  items: z.array(quizItemSchema).min(1),
});

export type QuizPack = z.infer<typeof quizPackSchema>;
