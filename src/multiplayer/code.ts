/**
 * Codes de salon : 6 caractères dans un alphabet sans ambiguïté (ni 0/O, ni 1/I/L),
 * affichés « K7M-P2Q ». Le code permet seulement d'entrer : chaque action est ensuite
 * vérifiée par l'identité du joueur et son rôle.
 */
export const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

export function generateRoomCode(randomBytes: (n: number) => Uint8Array): string {
  const bytes = randomBytes(CODE_LENGTH);
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

/** Saisie tolérante : minuscules, espaces et tiret acceptés ; O→0 et I/L→1 n'existent pas dans l'alphabet. */
export function normalizeRoomCode(raw: string): string | null {
  const clean = raw.toUpperCase().replace(/[\s-]/g, "");
  if (clean.length !== CODE_LENGTH) return null;
  return [...clean].every((c) => CODE_ALPHABET.includes(c)) ? clean : null;
}

export function formatRoomCode(code: string): string {
  return `${code.slice(0, 3)}-${code.slice(3)}`;
}
