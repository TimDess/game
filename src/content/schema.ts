import { z } from "zod";
import { CATEGORY_IDS, DECADES } from "./categories";

/** Métadonnées communes à tous les contenus, quel que soit le jeu. */
export const contentBaseSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/, "identifiant en minuscules, chiffres et tirets"),
  language: z.literal("fr"),
  category: z.enum(CATEGORY_IDS),
  /** 1 très facile · 2 facile · 3 moyen · 4 difficile · 5 expert */
  difficulty: z.number().int().min(1).max(5),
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

/** Affirmation vraie ou fausse, jeu « Info ou intox ». */
export const statementItemSchema = contentBaseSchema.extend({
  game: z.literal("info-intox"),
  statement: z.string().min(10).max(160),
  isTrue: z.boolean(),
  explanation: z.string().min(1).max(280),
  sources: z.array(z.object({ label: z.string().min(1), url: z.url() })).min(1),
});
export type StatementItem = z.infer<typeof statementItemSchema>;

/** Valeur à estimer, jeu « Juste chiffre ». */
export const estimateItemSchema = contentBaseSchema
  .extend({
    game: z.literal("juste-chiffre"),
    prompt: z.string().min(10).max(160),
    answer: z.number(),
    unit: z.string().min(1).max(30),
    min: z.number(),
    max: z.number(),
    /** Nombre de décimales acceptées à la saisie (0 = entier). */
    decimals: z.number().int().min(0).max(3).default(0),
    /** Date de référence pour une valeur qui évolue (population, record…). */
    referenceDate: z.string().max(60).optional(),
    sources: z.array(z.object({ label: z.string().min(1), url: z.url() })).min(1),
  })
  .superRefine((item, ctx) => {
    if (item.min >= item.max) ctx.addIssue({ code: "custom", message: "min doit être < max", path: ["min"] });
    if (item.answer < item.min || item.answer > item.max) {
      ctx.addIssue({ code: "custom", message: "la réponse doit être entre min et max", path: ["answer"] });
    }
  });
export type EstimateItem = z.infer<typeof estimateItemSchema>;

export const statementPackSchema = z.object({
  id: z.string(),
  title: z.string(),
  version: z.number().int().min(1),
  status: z.enum(["draft", "review", "published"]),
  items: z.array(statementItemSchema).min(1),
});

export const estimatePackSchema = z.object({
  id: z.string(),
  title: z.string(),
  version: z.number().int().min(1),
  status: z.enum(["draft", "review", "published"]),
  items: z.array(estimateItemSchema).min(1),
});

/** Personnage, personnalité, objet ou lieu à deviner par indices, jeu « Qui suis-je ? ». */
export const revealItemSchema = contentBaseSchema.extend({
  game: z.literal("qui-suis-je"),
  answer: z.string().min(1).max(60),
  /** Indices du plus difficile au plus facile. */
  clues: z.array(z.string().min(5).max(120)).min(3).max(4),
  sources: z.array(z.object({ label: z.string().min(1), url: z.url() })).min(1),
});
export type RevealItem = z.infer<typeof revealItemSchema>;

/** Carte à faire deviner, jeu « Fais-le deviner » (description, mots interdits, mime). */
export const performCardSchema = contentBaseSchema.extend({
  game: z.literal("fais-le-deviner"),
  word: z.string().min(1).max(40),
  /** Quatre mots interdits pour la variante « mots interdits ». */
  forbidden: z.array(z.string().min(1).max(30)).length(4),
  /** La carte peut être mimée sans difficulté ni contact physique. */
  mimable: z.boolean(),
});
export type PerformCard = z.infer<typeof performCardSchema>;

/** Paire de mots, jeu « L'Imposteur » (le mot proche sert à la variante « mot différent »). */
export const impostorPairSchema = contentBaseSchema.extend({
  game: z.literal("imposteur"),
  word: z.string().min(1).max(30),
  closeWord: z.string().min(1).max(30),
});
export type ImpostorPair = z.infer<typeof impostorPairSchema>;

/** Série d'événements à remettre dans l'ordre, jeu « Chronologie ». Les événements sont rangés du plus ancien au plus récent. */
export const chronoSetSchema = contentBaseSchema
  .extend({
    game: z.literal("chronologie"),
    prompt: z.string().min(10).max(120),
    events: z.array(z.object({ label: z.string().min(2).max(70), year: z.number().int().min(-5000).max(2030) })).min(3).max(5),
    sources: z.array(z.object({ label: z.string().min(1), url: z.url() })).min(1),
  })
  .superRefine((item, ctx) => {
    // Années strictement croissantes : une seule bonne réponse, sans égalité possible.
    item.events.forEach((e, i) => {
      if (i > 0 && e.year <= item.events[i - 1].year) {
        ctx.addIssue({ code: "custom", message: "les années doivent être strictement croissantes", path: ["events", i, "year"] });
      }
    });
  });
export type ChronoSet = z.infer<typeof chronoSetSchema>;

/** Question de préférence sans bonne réponse, jeu « La majorité ». */
export const pollItemSchema = contentBaseSchema
  .extend({
    game: z.literal("la-majorite"),
    prompt: z.string().min(8).max(120),
    options: z.array(z.string().min(1).max(36)).min(2).max(4),
  })
  .superRefine((item, ctx) => {
    if (new Set(item.options).size !== item.options.length) ctx.addIssue({ code: "custom", message: "options en double", path: ["options"] });
  });
export type PollItem = z.infer<typeof pollItemSchema>;

/** Son à reconnaître, jeu « Reconnais le son ». Fichier libre de droits, auteur et licence obligatoires. */
export const soundItemSchema = contentBaseSchema
  .extend({
    game: z.literal("reconnais-le-son"),
    /** Fichier servi par l'application, nom opaque (il ne doit pas trahir la réponse). */
    file: z.string().regex(/^\/sons\/[a-z0-9]{6}\.mp3$/, "fichier /sons/<6 caractères>.mp3"),
    options: z.array(z.string().min(1).max(40)).min(2).max(4),
    answerIndex: z.number().int().min(0),
    credit: z.object({
      author: z.string().min(1).max(160),
      license: z.string().min(2).max(40),
      licenseUrl: z.url().optional(),
      sourceUrl: z.url(),
    }),
  })
  .superRefine((item, ctx) => {
    if (item.answerIndex >= item.options.length) ctx.addIssue({ code: "custom", message: "answerIndex hors des options", path: ["answerIndex"] });
    if (new Set(item.options).size !== item.options.length) ctx.addIssue({ code: "custom", message: "options en double", path: ["options"] });
    // Licences acceptées : domaine public, CC0 ou CC BY (jamais NC ni ND ; pas de SA pour rester simple).
    if (!/^(public domain|cc0|cc by [0-9.]+( [a-z]{2})?)$/i.test(item.credit.license)) {
      ctx.addIssue({ code: "custom", message: "licence non acceptée (domaine public, CC0 ou CC BY)", path: ["credit", "license"] });
    }
  });
export type SoundItem = z.infer<typeof soundItemSchema>;

/**
 * Morceau du blind test « DJ » : seulement des métadonnées (titre, artiste, année).
 * Aucune musique n'est stockée ni diffusée : l'organisateur joue le morceau depuis sa propre application.
 */
export const songItemSchema = contentBaseSchema.extend({
  game: z.literal("blind-test"),
  title: z.string().min(1).max(60),
  artist: z.string().min(1).max(60),
  year: z.number().int().min(1900).max(2030),
  sources: z.array(z.object({ label: z.string().min(1), url: z.url() })).min(1),
});
export type SongItem = z.infer<typeof songItemSchema>;

const packOf = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ id: z.string(), title: z.string(), version: z.number().int().min(1), status: z.enum(["draft", "review", "published"]), items: z.array(item).min(1) });

export const revealPackSchema = packOf(revealItemSchema);
export const performPackSchema = packOf(performCardSchema);
export const impostorPackSchema = packOf(impostorPairSchema);
export const chronoPackSchema = packOf(chronoSetSchema);
export const pollPackSchema = packOf(pollItemSchema);
export const soundPackSchema = packOf(soundItemSchema);
export const songPackSchema = packOf(songItemSchema);
