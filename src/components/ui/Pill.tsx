import type { ButtonHTMLAttributes } from "react";

interface PillProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected: boolean;
}

/** Pastille sélectionnable (choix unique ou multiple). Annonce son état via aria-pressed. */
export function Pill({ selected, className = "", type = "button", ...rest }: PillProps) {
  return (
    <button
      type={type}
      aria-pressed={selected}
      className={`press min-h-11 rounded-full px-4 text-sm font-bold transition-colors ${
        selected ? "bg-violet text-on-violet" : "bg-table text-ink"
      } ${className}`}
      {...rest}
    />
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

/** Sélecteur segmenté (radiogroup) pour un choix exclusif court. */
export function Segmented<T extends string>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-full bg-surface p-1 shadow-soft">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          onClick={() => onChange(o.value)}
          className={`min-h-11 flex-1 rounded-full px-2 text-sm font-bold transition-colors ${
            o.value === value ? "bg-ink text-bg" : "text-muted"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
