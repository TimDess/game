interface TimerRingProps {
  remainingMs: number;
  totalMs: number;
  paused?: boolean;
  size?: number;
}

const RADIUS = 32;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * Chrono : anneau qui se vide + secondes en chiffres. Il change de couleur et tremble
 * sous 5 secondes (le tremblement est coupé si les animations sont réduites).
 */
export function TimerRing({ remainingMs, totalMs, paused = false, size = 78 }: TimerRingProps) {
  const seconds = Math.ceil(remainingMs / 1000);
  const ratio = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const hurry = seconds <= 5 && !paused && remainingMs > 0;
  return (
    <div
      role="timer"
      aria-label={paused ? `Chrono en pause, ${seconds} secondes restantes` : `${seconds} secondes restantes`}
      className={`relative shrink-0 ${hurry ? "anim-hurry" : ""}`}
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox="0 0 78 78" aria-hidden className="-rotate-90">
        <circle cx="39" cy="39" r={RADIUS} fill="var(--surface)" stroke="var(--table)" strokeWidth="10" />
        <circle
          cx="39"
          cy="39"
          r={RADIUS}
          fill="none"
          stroke={hurry ? "var(--apricot)" : "var(--violet)"}
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - ratio)}
          style={{ transition: "stroke-dashoffset 0.25s linear, stroke 0.3s" }}
        />
      </svg>
      <span aria-hidden className="absolute inset-0 flex flex-col items-center justify-center leading-none">
        <span className="font-display text-[27px] font-black tabular-nums">{seconds}</span>
        <span className="text-[10px] font-extrabold tracking-wide text-muted">{paused ? "PAUSE" : "SEC"}</span>
      </span>
    </div>
  );
}
