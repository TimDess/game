import type { Avatar, AvatarColor, AvatarShape } from "@/engine/core/types";

/** Classes écrites en entier pour que Tailwind les détecte. */
const COLOR_CLASS: Record<AvatarColor, string> = {
  apricot: "bg-apricot",
  sage: "bg-sage",
  rose: "bg-rose",
  sky: "bg-sky",
  butter: "bg-butter",
  lilac: "bg-lilac",
  peach: "bg-peach",
  mint: "bg-mint",
};

export const SHAPE_RADIUS: Record<AvatarShape, string> = {
  round: "50%",
  square: "28%",
  arch: "50% 50% 28% 28%",
  tile: "18%",
};

export function tokenColorClass(color: AvatarColor): string {
  return COLOR_CLASS[color];
}

interface TokenProps {
  avatar: Avatar;
  size?: number;
  className?: string;
  /** Animation de chute à l'apparition. */
  drop?: boolean;
  delay?: number;
}

/** Pion-avatar : une forme colorée avec deux yeux. Décoratif (le nom est toujours affiché à côté). */
export function Token({ avatar, size = 44, className = "", drop = false, delay = 0 }: TokenProps) {
  const eye = Math.max(4, Math.round(size / 9));
  return (
    <span
      aria-hidden
      className={`${COLOR_CLASS[avatar.color]} inline-flex shrink-0 items-center justify-center shadow-piece ${drop ? "anim-piece-drop" : ""} ${className}`}
      style={{ width: size, height: size, borderRadius: SHAPE_RADIUS[avatar.shape], gap: eye, animationDelay: drop ? `${delay}s` : undefined }}
    >
      <span className="rounded-full bg-piece-ink" style={{ width: eye, height: eye }} />
      <span className="rounded-full bg-piece-ink" style={{ width: eye, height: eye }} />
    </span>
  );
}
