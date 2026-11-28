import type { ActionContext, Player, PlayerId, ReduceResult } from "../../core/types";

/**
 * Mécanique « deduce » (jeu L'Imposteur), version un seul téléphone.
 * 1. Chacun découvre son rôle en secret (écran de passage, confirmation d'identité).
 * 2. Tour d'indices à l'oral, puis discussion.
 * 3. Vote : au signal, tout le monde pointe du doigt ; l'animateur saisit le joueur désigné.
 * 4. Révélation. Si l'imposteur est démasqué, il a une dernière chance : deviner le mot.
 *
 * Confidentialité : sur un téléphone partagé, l'état complet est sur l'appareil. Les écrans
 * de passage protègent des regards accidentels, pas d'une personne qui voudrait tricher.
 */

export type ImpostorVariant = "blank" | "close";

export type DeducePhase = "roles" | "clues" | "vote" | "verdict" | "finished";

export interface DeduceState {
  version: number;
  phase: DeducePhase;
  players: Player[];
  variant: ImpostorVariant;
  contentId: string;
  word: string;
  /** Mot de l'imposteur en variante « mot proche » ; null s'il ne reçoit rien. */
  impostorWord: string | null;
  impostorId: PlayerId;
  /** Ordre de découverte des rôles. */
  order: PlayerId[];
  revealIndex: number;
  /** Le joueur courant a-t-il son rôle affiché ? */
  roleVisible: boolean;
  firstSpeaker: PlayerId;
  accusedId: PlayerId | null;
  /** Dernière chance de l'imposteur démasqué : a-t-il trouvé le mot ? */
  impostorGuessed: boolean | null;
}

export type DeduceAction =
  | { type: "show_role" }
  | { type: "hide_role" }
  | { type: "start_vote" }
  | { type: "accuse"; playerId: PlayerId }
  | { type: "last_chance"; guessed: boolean }
  | { type: "finish" };

export function createDeduceState(input: {
  players: Player[];
  contentId: string;
  word: string;
  closeWord: string;
  variant: ImpostorVariant;
  impostorIndex: number;
  firstSpeakerIndex: number;
  startOffset?: number;
}): DeduceState {
  const n = input.players.length;
  if (n < 3) throw new Error("Au moins 3 joueurs");
  const order = input.players.map((_, i) => input.players[(i + (input.startOffset ?? 0)) % n].id);
  return {
    version: 0,
    phase: "roles",
    players: input.players,
    variant: input.variant,
    contentId: input.contentId,
    word: input.word,
    impostorWord: input.variant === "close" ? input.closeWord : null,
    impostorId: input.players[input.impostorIndex % n].id,
    order,
    revealIndex: 0,
    roleVisible: false,
    firstSpeaker: input.players[input.firstSpeakerIndex % n].id,
    accusedId: null,
    impostorGuessed: null,
  };
}

/** Ce que voit un joueur précis. Seule source de vérité pour l'affichage du rôle. */
export function roleOf(state: DeduceState, playerId: PlayerId): { impostor: boolean; word: string | null } {
  const impostor = playerId === state.impostorId;
  // En variante « mot proche », l'imposteur ne sait pas qu'il l'est : il voit juste un mot.
  if (impostor) return { impostor: state.variant === "blank", word: state.impostorWord };
  return { impostor: false, word: state.word };
}

export function reduceDeduce(state: DeduceState, action: DeduceAction, _ctx: ActionContext): ReduceResult<DeduceState> {
  void _ctx;
  const bump = (s: DeduceState): ReduceResult<DeduceState> => ({ ok: true, state: { ...s, version: s.version + 1 } });
  const fail = (error: string): ReduceResult<DeduceState> => ({ ok: false, error });
  switch (action.type) {
    case "show_role":
      if (state.phase !== "roles" || state.roleVisible) return fail("wrong_phase");
      return bump({ ...state, roleVisible: true });
    case "hide_role": {
      if (state.phase !== "roles" || !state.roleVisible) return fail("wrong_phase");
      const next = state.revealIndex + 1;
      if (next >= state.order.length) return bump({ ...state, roleVisible: false, phase: "clues" });
      return bump({ ...state, roleVisible: false, revealIndex: next });
    }
    case "start_vote":
      if (state.phase !== "clues") return fail("wrong_phase");
      return bump({ ...state, phase: "vote" });
    case "accuse":
      if (state.phase !== "vote") return fail("wrong_phase");
      if (!state.players.some((p) => p.id === action.playerId)) return fail("unknown_player");
      return bump({ ...state, phase: "verdict", accusedId: action.playerId });
    case "last_chance":
      if (state.phase !== "verdict" || state.accusedId !== state.impostorId) return fail("wrong_phase");
      return bump({ ...state, impostorGuessed: action.guessed, phase: "finished" });
    case "finish":
      if (state.phase !== "verdict" || state.accusedId === state.impostorId) return fail("wrong_phase");
      return bump({ ...state, phase: "finished" });
  }
}

/**
 * Scores : imposteur non démasqué → 100 pour lui.
 * Démasqué → 100 pour chacun des autres, et 50 pour l'imposteur s'il devine le mot.
 */
export function deduceScores(state: DeduceState): Record<PlayerId, number> {
  const scores: Record<PlayerId, number> = {};
  state.players.forEach((p) => (scores[p.id] = 0));
  if (state.phase !== "finished" || state.accusedId === null) return scores;
  const caught = state.accusedId === state.impostorId;
  if (!caught) scores[state.impostorId] = 100;
  else {
    state.players.forEach((p) => {
      if (p.id !== state.impostorId) scores[p.id] = 100;
    });
    if (state.impostorGuessed) scores[state.impostorId] = 50;
  }
  return scores;
}
