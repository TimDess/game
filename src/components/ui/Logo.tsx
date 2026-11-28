import { APP } from "@/config/app";

/**
 * Logo « le joyeux mélange » : les lettres de « bazar » sont posées en vrac.
 * Les couleurs et angles sont fixes (identité), le texte vient de la configuration.
 */
const JUMBLE: Record<number, { rotate: number; y: number; color: string }> = {
  6: { rotate: -9, y: -2, color: "var(--violet)" },
  7: { rotate: 8, y: 3, color: "var(--apricot)" },
  8: { rotate: -6, y: -4, color: "var(--violet)" },
  9: { rotate: 11, y: 2, color: "var(--logo-rose)" },
  10: { rotate: -4, y: -1, color: "var(--logo-green)" },
};

export function Logo({ size = 26, animated = true }: { size?: number; animated?: boolean }) {
  const letters = Array.from(APP.wordmark);
  return (
    <span
      role="img"
      aria-label={APP.name}
      className="font-display inline-flex items-baseline font-black whitespace-nowrap"
      style={{ fontSize: size, letterSpacing: "-0.03em", lineHeight: 1 }}
    >
      {letters.map((ch, i) => {
        const jumble = JUMBLE[i];
        if (ch === " ") return <span key={i} aria-hidden style={{ width: size * 0.3 }} />;
        return (
          <span
            key={i}
            aria-hidden
            className="inline-block"
            style={{
              color: jumble?.color ?? "var(--ink)",
              transform: jumble ? `rotate(${jumble.rotate}deg) translateY(${jumble.y}px)` : undefined,
              animation: animated ? `letter-drop 0.7s var(--ease-spring) ${i * 0.05}s both` : undefined,
            }}
          >
            {ch}
          </span>
        );
      })}
    </span>
  );
}
