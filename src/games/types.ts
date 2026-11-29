import type { AvatarShape, GameId, MechanicId, Participation, Support } from "@/engine/core/types";

export type GameFamily = "savoir" | "soiree" | "creatif" | "social" | "rapidite";
export type GameColor = "violet" | "apricot" | "sage" | "rose" | "sky" | "butter" | "peach" | "mint";

/** Ce que chaque jeu déclare pour que le moteur ne le propose jamais hors de sa configuration. */
export interface GameCapabilities {
  players: { min: number; max: number };
  participation: Participation[];
  supports: Record<Support, boolean>;
  offline: boolean;
  needs: { audio?: boolean; video?: boolean; voice?: boolean; gestures?: boolean; typing?: "none" | "short" | "free" };
}

export interface GameDefinition {
  id: GameId;
  mechanic: MechanicId;
  meta: {
    name: string;
    tagline: string;
    /** Règle en une phrase, affichée à l'introduction de la manche. */
    oneLineRule: string;
    color: GameColor;
    shape: AvatarShape;
    family: GameFamily;
    durationMinutes: number;
    /** false : jamais tiré au sort dans le Mix (le blind test demande un DJ prêt). */
    inMix?: boolean;
  };
  capabilities: GameCapabilities;
}
