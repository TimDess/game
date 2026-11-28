/**
 * Générateur pseudo-aléatoire déterministe (mulberry32).
 * Le moteur n'appelle jamais Math.random : le hasard est injecté via une graine,
 * ce qui rend les parties reproductibles et testables.
 */
export interface Rng {
  /** Nombre dans [0, 1). */
  next(): number;
  /** Entier dans [0, max). */
  int(max: number): number;
  /** Copie mélangée (Fisher-Yates), le tableau d'origine n'est pas modifié. */
  shuffle<T>(items: readonly T[]): T[];
}

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (max: number) => {
    if (!Number.isInteger(max) || max <= 0) throw new RangeError("max doit être un entier > 0");
    return Math.floor(next() * max);
  };
  const shuffle = <T,>(items: readonly T[]): T[] => {
    const copy = items.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = int(i + 1);
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  return { next, int, shuffle };
}

/** Graine aléatoire à utiliser à la frontière (UI), jamais dans le moteur. */
export function randomSeed(): number {
  return Math.floor(Math.random() * 2 ** 32);
}
