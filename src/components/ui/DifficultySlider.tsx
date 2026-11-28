"use client";

import { t } from "@/i18n";
import { useId } from "react";
import { DIFFICULTY_LABELS, type DifficultyLevel } from "@/content/select";

interface Props {
  value: DifficultyLevel;
  onChange: (value: DifficultyLevel) => void;
  compact?: boolean;
}

/** Curseur de niveau 1 à 5, avec libellé et explication. Accessible au clavier (flèches). */
export function DifficultySlider({ value, onChange, compact = false }: Props) {
  const id = useId();
  const { label, hint } = DIFFICULTY_LABELS[value];
  return (
    <div className={compact ? "" : "rounded-[22px] bg-surface p-4 shadow-soft"}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-bold">
          {t.difficulty.label}
        </label>
        <span className="font-display text-lg font-extrabold text-violet">{label}</span>
      </div>
      <input
        id={id}
        type="range"
        min={1}
        max={5}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value) as DifficultyLevel)}
        aria-valuetext={t.difficulty.valueText(label, value)}
        className="mt-3 h-11 w-full cursor-pointer accent-(--violet)"
      />
      <div aria-hidden className="flex justify-between px-1 text-xs font-bold text-muted">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={n === value ? "text-ink" : ""}>
            {n}
          </span>
        ))}
      </div>
      {!compact && <p className="mt-2 text-sm text-muted">{hint} {t.difficulty.youngerHint}</p>}
    </div>
  );
}
