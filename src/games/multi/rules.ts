import { allChronoSets, allEstimateItems, allPollItems, allQuizItems, allSongItems, allSoundItems, allStatementItems } from "@/content";
import { prepareSound, type SoundRoundItem } from "@/games/reconnais-le-son/setup";
import { selectDeck, youngestPlayer, type DifficultyLevel, type SelectableContent } from "@/content/select";
import type { Rng } from "@/engine/core/rng";
import type { Player, PlayerId } from "@/engine/core/types";
import { prepareQuestion, type AnswerQuestion } from "@/engine/mechanics/answer/reducer";
import { roundTo } from "@/engine/mechanics/estimate/reducer";
import { orderPoints, presentOrder } from "@/engine/mechanics/order/reducer";
import { pollOutcome } from "@/engine/mechanics/poll/reducer";
import type { SimultaneousRules } from "@/engine/mechanics/simultaneous";

/**
 * Jeux jouables « chacun son téléphone » : chacun est une déclinaison du moteur simultané.
 * Pour chaque jeu : préparer les contenus (identiques pour tous, choisis pour le plus jeune joueur),
 * valider une réponse, compter les points, et ce que chaque téléphone a le droit d'afficher
 * avant et après la révélation.
 */

export const MULTI_GAME_IDS = ["quiz", "info-intox", "juste-chiffre", "la-majorite", "chronologie", "reconnais-le-son", "blind-test"] as const;
export type MultiGameId = (typeof MULTI_GAME_IDS)[number];
export type RoomLength = "quick" | "standard" | "evening";

interface Source {
  id: string;
  sourceUrl?: string;
  sourceLabel?: string;
}

/* ─── Éléments par jeu ──────────────────────────────────────────────── */
export type QuizItem = AnswerQuestion;
export interface StatementItem extends Source {
  statement: string;
  isTrue: boolean;
  explanation: string;
}
export interface EstimateItem extends Source {
  prompt: string;
  answer: number;
  unit: string;
  min: number;
  max: number;
  decimals: number;
  referenceDate?: string;
  explanation?: string;
}
export interface PollItem {
  id: string;
  prompt: string;
  options: string[];
}
export interface ChronoItem extends Source {
  prompt: string;
  events: { label: string; year: number }[];
  presented: number[];
  explanation?: string;
}

export interface MultiGameSpec<I extends { id: string }, S> {
  id: MultiGameId;
  minPlayers: number;
  /** false : jamais tiré au sort dans le Mix. */
  inMix?: boolean;
  /** L'organisateur est le DJ : il ne joue pas et voit la réponse en privé pour lancer le morceau. */
  djHost?: boolean;
  /** Ce que seul le DJ voit pendant la question. */
  djItem?(item: I): unknown;
  rules: SimultaneousRules<I, S>;
  /** Nombre d'éléments : partie consacrée à ce seul jeu, ou manche courte dans un Mix. */
  count(length: RoomLength, mix: boolean): number;
  build(input: { players: Player[]; count: number; rng: Rng; difficulty: DifficultyLevel; usedIds: ReadonlySet<string> }): I[];
  /** Pendant la question : jamais la bonne réponse. */
  publicItem(item: I): unknown;
  /** Après la révélation. */
  revealItem(item: I): unknown;
}

function pick<T extends SelectableContent>(pool: readonly T[], input: { players: Player[]; count: number; rng: Rng; difficulty: DifficultyLevel; usedIds: ReadonlySet<string> }): T[] {
  const reference = youngestPlayer(input.players);
  return selectDeck(pool, {
    turnPlayers: Array.from({ length: input.count }, () => reference),
    players: input.players,
    rng: input.rng,
    difficulty: input.difficulty,
    recentIds: input.usedIds,
  });
}

const source = (s?: { label: string; url: string }[]) => ({ sourceUrl: s?.[0]?.url, sourceLabel: s?.[0]?.label });
const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);

const quiz: MultiGameSpec<QuizItem, number> = {
  id: "quiz",
  minPlayers: 2,
  rules: {
    parse: (item, raw) => (isInt(raw) && raw >= 0 && raw < item.options.length ? raw : null),
    score: (item, subs) => Object.fromEntries(Object.entries(subs).map(([id, c]) => [id, c === item.correctIndex ? 100 : 0])),
  },
  count: (length, mix) => (mix ? 3 : { quick: 5, standard: 10, evening: 15 }[length]),
  build: (input) => pick(allQuizItems(), input).map((q) => prepareQuestion(q, input.rng)),
  publicItem: (q) => ({ prompt: q.prompt, options: q.options, category: q.category }),
  revealItem: (q) => ({ correctIndex: q.correctIndex, explanation: q.explanation, sourceUrl: q.sourceUrl, sourceLabel: q.sourceLabel }),
};

const infoIntox: MultiGameSpec<StatementItem, boolean> = {
  id: "info-intox",
  minPlayers: 2,
  rules: {
    parse: (_item, raw) => (typeof raw === "boolean" ? raw : null),
    score: (item, subs) => Object.fromEntries(Object.entries(subs).map(([id, v]) => [id, v === item.isTrue ? 100 : 0])),
  },
  count: (length, mix) => (mix ? 3 : { quick: 5, standard: 8, evening: 12 }[length]),
  build: (input) =>
    pick(allStatementItems(), input).map((s) => ({ id: s.id, statement: s.statement, isTrue: s.isTrue, explanation: s.explanation, ...source(s.sources) })),
  publicItem: (s) => ({ statement: s.statement }),
  revealItem: (s) => ({ isTrue: s.isTrue, explanation: s.explanation, sourceUrl: s.sourceUrl, sourceLabel: s.sourceLabel }),
};

/** Juste chiffre : 100 au plus proche, 50 au deuxième (ex æquo au même rang). Fonction pure, testée. */
export function estimatePoints(answer: number, subs: Record<PlayerId, number>): Record<PlayerId, number> {
  const entries = Object.entries(subs).map(([id, v]) => ({ id, d: Math.abs(v - answer) }));
  const distances = Array.from(new Set(entries.map((e) => e.d))).sort((a, b) => a - b);
  return Object.fromEntries(
    entries.map((e) => {
      const rank = entries.filter((x) => x.d < e.d).length + 1;
      return [e.id, rank === 1 ? 100 : rank === 2 && distances.length > 1 ? 50 : 0];
    }),
  );
}

const justeChiffre: MultiGameSpec<EstimateItem, number> = {
  id: "juste-chiffre",
  minPlayers: 2,
  rules: {
    parse: (item, raw) => (typeof raw === "number" && Number.isFinite(raw) && raw >= item.min && raw <= item.max ? roundTo(raw, item.decimals) : null),
    score: (item, subs) => estimatePoints(item.answer, subs),
  },
  count: (length, mix) => (mix ? 2 : { quick: 3, standard: 5, evening: 8 }[length]),
  build: (input) =>
    pick(allEstimateItems(), input).map((e) => ({
      id: e.id,
      prompt: e.prompt,
      answer: e.answer,
      unit: e.unit,
      min: e.min,
      max: e.max,
      decimals: e.decimals,
      referenceDate: e.referenceDate,
      explanation: e.explanation,
      ...source(e.sources),
    })),
  publicItem: (e) => ({ prompt: e.prompt, unit: e.unit, min: e.min, max: e.max, decimals: e.decimals, referenceDate: e.referenceDate }),
  revealItem: (e) => ({ answer: e.answer, explanation: e.explanation, sourceUrl: e.sourceUrl, sourceLabel: e.sourceLabel }),
};

const laMajorite: MultiGameSpec<PollItem, number> = {
  id: "la-majorite",
  minPlayers: 3,
  rules: {
    parse: (item, raw) => (isInt(raw) && raw >= 0 && raw < item.options.length ? raw : null),
    score: (item, subs) => {
      const { majority } = pollOutcome(subs, item.options.length);
      return Object.fromEntries(Object.entries(subs).map(([id, c]) => [id, majority !== null && c === majority ? 100 : 0]));
    },
  },
  count: (length, mix) => (mix ? 3 : { quick: 5, standard: 8, evening: 12 }[length]),
  build: (input) => pick(allPollItems(), input).map((q) => ({ id: q.id, prompt: q.prompt, options: q.options.slice() })),
  publicItem: (q) => ({ prompt: q.prompt, options: q.options }),
  revealItem: () => ({}),
};

const chronologie: MultiGameSpec<ChronoItem, number[]> = {
  id: "chronologie",
  minPlayers: 2,
  rules: {
    parse: (item, raw) => {
      const n = item.events.length;
      if (!Array.isArray(raw) || raw.length !== n || !raw.every((v) => isInt(v) && v >= 0 && v < n) || new Set(raw).size !== n) return null;
      return raw as number[];
    },
    score: (_item, subs) => Object.fromEntries(Object.entries(subs).map(([id, order]) => [id, orderPoints(order)])),
  },
  count: (length, mix) => (mix ? 1 : { quick: 2, standard: 3, evening: 5 }[length]),
  build: (input) =>
    pick(allChronoSets(), input).map((c) => ({
      id: c.id,
      prompt: c.prompt,
      events: c.events.map((e) => ({ label: e.label, year: e.year })),
      presented: presentOrder(c.events.length, input.rng),
      explanation: c.explanation,
      ...source(c.sources),
    })),
  // Les années ne sont pas envoyées avant la révélation : seulement les libellés, dans le désordre.
  publicItem: (c) => ({ prompt: c.prompt, cards: c.presented.map((i) => ({ index: i, label: c.events[i].label })) }),
  revealItem: (c) => ({ events: c.events, explanation: c.explanation, sourceUrl: c.sourceUrl, sourceLabel: c.sourceLabel }),
};

const reconnaisLeSon: MultiGameSpec<SoundRoundItem, number> = {
  id: "reconnais-le-son",
  minPlayers: 2,
  rules: {
    parse: (item, raw) => (isInt(raw) && raw >= 0 && raw < item.options.length ? raw : null),
    score: (item, subs) => Object.fromEntries(Object.entries(subs).map(([id, c]) => [id, c === item.answerIndex ? 100 : 0])),
  },
  count: (length, mix) => (mix ? 3 : { quick: 5, standard: 8, evening: 12 }[length]),
  build: (input) => pick(allSoundItems(), input).map((s) => prepareSound(s, input.rng)),
  // Le nom du fichier est opaque : il ne trahit pas la réponse.
  publicItem: (s) => ({ file: s.file, options: s.options }),
  revealItem: (s) => ({ answerIndex: s.answerIndex, credit: s.credit }),
};

export interface SongItem {
  id: string;
  title: string;
  artist: string;
  year: number;
  options: string[];
  answerIndex: number;
}

const blindTest: MultiGameSpec<SongItem, number> = {
  id: "blind-test",
  minPlayers: 3,
  inMix: false,
  djHost: true,
  rules: {
    parse: (item, raw) => (isInt(raw) && raw >= 0 && raw < item.options.length ? raw : null),
    score: (item, subs) => Object.fromEntries(Object.entries(subs).map(([id, c]) => [id, c === item.answerIndex ? 100 : 0])),
  },
  count: (length) => ({ quick: 5, standard: 8, evening: 12 }[length]),
  build: (input) => {
    const all = allSongItems();
    return pick(all, input).map((song) => {
      // Trois autres titres, de préférence de la même décennie, pour un choix à 4.
      const same = input.rng.shuffle(all.filter((s) => s.id !== song.id && Math.floor(s.year / 10) === Math.floor(song.year / 10)));
      const others = input.rng.shuffle(all.filter((s) => s.id !== song.id && !same.includes(s)));
      const decoys = [...same, ...others].slice(0, 3).map((s) => s.title);
      const options = input.rng.shuffle([song.title, ...decoys]);
      return { id: song.id, title: song.title, artist: song.artist, year: song.year, options, answerIndex: options.indexOf(song.title) };
    });
  },
  publicItem: (s) => ({ options: s.options }),
  revealItem: (s) => ({ answerIndex: s.answerIndex, title: s.title, artist: s.artist, year: s.year }),
  djItem: (s) => ({ title: s.title, artist: s.artist, year: s.year }),
};

export const MULTI_GAMES = {
  quiz,
  "info-intox": infoIntox,
  "juste-chiffre": justeChiffre,
  "la-majorite": laMajorite,
  chronologie,
  "reconnais-le-son": reconnaisLeSon,
  "blind-test": blindTest,
} as unknown as Record<MultiGameId, MultiGameSpec<{ id: string }, unknown>>;

export const isMultiGameId = (v: unknown): v is MultiGameId => (MULTI_GAME_IDS as readonly unknown[]).includes(v);
