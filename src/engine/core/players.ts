import { AVATAR_COLORS, AVATAR_SHAPES, type Avatar, type Player } from "./types";

/**
 * Attribue un avatar distinct de ceux déjà présents (couleur et forme),
 * en tournant dans une liste stable pour que deux joueurs voisins se distinguent bien.
 */
export function nextAvatar(existing: readonly Pick<Player, "avatar">[]): Avatar {
  const used = new Set(existing.map((p) => `${p.avatar.shape}:${p.avatar.color}`));
  const usedColors = new Set(existing.map((p) => p.avatar.color));
  const index = existing.length;
  // Couleur : d'abord une couleur jamais utilisée.
  const color =
    AVATAR_COLORS.find((c) => !usedColors.has(c)) ?? AVATAR_COLORS[index % AVATAR_COLORS.length];
  for (let k = 0; k < AVATAR_SHAPES.length; k++) {
    const shape = AVATAR_SHAPES[(index + k) % AVATAR_SHAPES.length];
    if (!used.has(`${shape}:${color}`)) return { shape, color };
  }
  return { shape: AVATAR_SHAPES[index % AVATAR_SHAPES.length], color };
}

/** Nettoie un pseudonyme saisi : espaces superflus, longueur maximale. */
export function sanitizeName(raw: string, maxLength: number): string {
  return raw.replace(/\s+/g, " ").trim().slice(0, maxLength);
}

/** Vrai si le nom est déjà pris (comparaison insensible à la casse et aux accents). */
export function isNameTaken(name: string, players: readonly Player[], exceptId?: string): boolean {
  const key = normalizeForCompare(name);
  return players.some((p) => p.id !== exceptId && normalizeForCompare(p.name) === key);
}

export function normalizeForCompare(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
