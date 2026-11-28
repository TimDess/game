"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { loadSavedTables, type SavedTable } from "./savedTables";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Token } from "@/components/ui/Token";
import { LOCAL_PARTY_LIMITS } from "@/config/app";
import { isNameTaken, nextAvatar, sanitizeName } from "@/engine/core/players";
import { AGE_BANDS, type AgeBandId, type Player } from "@/engine/core/types";

interface Props {
  players: Player[];
  onChange: (players: Player[]) => void;
  /** Charge une tablée enregistrée (joueurs et réglages). */
  onLoadTable?: (table: SavedTable) => void;
}

/** Position des pions autour de la table (décoratif). */
function seat(i: number, n: number) {
  const a = -Math.PI / 2 + (i / Math.max(n, 1)) * Math.PI * 2;
  return { left: `calc(50% + ${Math.cos(a) * 41}% - 22px)`, top: `calc(50% + ${Math.sin(a) * 38}% - 22px)` };
}

export function SetupPlayers({ players, onChange, onLoadTable }: Props) {
  const [saved, setSaved] = useState<SavedTable[]>([]);
  useEffect(() => {
    // Lecture du stockage local après montage (inconnu au pré-rendu).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(loadSavedTables());
  }, []);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();
  const errorId = useId();
  const full = players.length >= LOCAL_PARTY_LIMITS.maxPlayers;

  function add(e: FormEvent) {
    e.preventDefault();
    const name = sanitizeName(draft, LOCAL_PARTY_LIMITS.maxNameLength);
    if (!name) return setError("Écris un prénom ou un pseudo.");
    if (isNameTaken(name, players)) return setError(`« ${name} » est déjà à table. Ajoute une initiale ?`);
    if (full) return setError(`${LOCAL_PARTY_LIMITS.maxPlayers} joueurs maximum sur un seul téléphone.`);
    const player: Player = { id: `p-${Date.now().toString(36)}-${players.length}`, name, avatar: nextAvatar(players) };
    onChange([...players, player]);
    setDraft("");
    setError(null);
  }

  const setAge = (id: string, band: string) =>
    onChange(players.map((p) => (p.id === id ? { ...p, ageBand: band ? (band as AgeBandId) : undefined } : p)));
  const remove = (id: string) => onChange(players.filter((p) => p.id !== id));

  return (
    <div className="anim-fade-up">
      <h1 className="font-display text-[32px] leading-[1.04] font-extrabold tracking-[-0.035em]">
        Qui est là <span className="text-violet">ce soir</span> ?
      </h1>

      {saved.length > 0 && onLoadTable && (
        <section aria-labelledby="saved-title" className="mt-4">
          <h2 id="saved-title" className="text-sm font-bold">
            Tablées enregistrées
          </h2>
          <ul className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1">
            {saved.map((t) => (
              <li key={t.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => onLoadTable(t)}
                  className="press flex min-h-12 items-center gap-2 rounded-full bg-surface py-1.5 pr-4 pl-2 text-sm font-bold shadow-soft"
                  aria-label={`Charger la tablée ${t.name} (${t.players.length} joueurs)`}
                >
                  <span aria-hidden className="flex -space-x-2">
                    {t.players.slice(0, 3).map((p) => (
                      <Token key={p.id} avatar={p.avatar} size={26} />
                    ))}
                  </span>
                  {t.name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div aria-hidden className="relative mx-auto mt-4 h-44 w-full max-w-sm">
        <div className="absolute inset-x-7 inset-y-6 rounded-[50%] bg-table" />
        <div className="absolute inset-0 flex items-center justify-center font-display text-3xl font-black text-muted">
          {players.length}
        </div>
        {players.map((p, i) => (
          <span key={p.id} className="absolute transition-all duration-500" style={seat(i, players.length)}>
            <Token avatar={p.avatar} size={44} drop />
          </span>
        ))}
      </div>

      <form onSubmit={add} className="mt-4 flex gap-2" noValidate>
        <label htmlFor={inputId} className="sr-only">
          Prénom ou pseudo
        </label>
        <input
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={LOCAL_PARTY_LIMITS.maxNameLength}
          placeholder="Prénom ou pseudo"
          autoComplete="off"
          enterKeyHint="done"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          disabled={full}
          className="min-h-13 min-w-0 flex-1 rounded-full border-2 border-edge bg-surface px-5 text-base font-semibold text-ink placeholder:text-muted focus:border-violet focus:outline-none disabled:opacity-60"
        />
        <Button type="submit" size="md" variant="secondary" disabled={full} aria-label="Ajouter ce joueur">
          <Icon name="plus" /> Ajouter
        </Button>
      </form>
      <p id={errorId} role="alert" className="mt-2 min-h-5 px-2 text-sm font-semibold text-ink">
        {error}
      </p>

      <ul className="mt-1 flex flex-col gap-2" aria-label="Joueurs">
        {players.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-[22px] bg-surface p-2 pr-2 shadow-soft">
            <Token avatar={p.avatar} size={40} />
            <span className="line-clamp-2 min-w-0 flex-1 text-base leading-tight font-bold break-words">{p.name}</span>
            <label className="sr-only" htmlFor={`age-${p.id}`}>
              Génération de {p.name}
            </label>
            <select
              id={`age-${p.id}`}
              value={p.ageBand ?? ""}
              onChange={(e) => setAge(p.id, e.target.value)}
              className="min-h-11 w-[6.75rem] shrink-0 rounded-full bg-table px-3 text-sm font-semibold text-ink"
            >
              <option value="">Âge ?</option>
              {AGE_BANDS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.id === "71+" ? "71 ans +" : `${b.id} ans`}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => remove(p.id)}
              aria-label={`Retirer ${p.name}`}
              className="press inline-flex size-11 items-center justify-center rounded-full text-muted"
            >
              <Icon name="close" size={18} />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 px-2 text-sm text-muted">
        L&apos;âge est facultatif : il sert seulement à proposer des questions adaptées à chacun.
      </p>
    </div>
  );
}
