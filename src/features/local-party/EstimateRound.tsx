"use client";

import { motion } from "motion/react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Token } from "@/components/ui/Token";
import { estimateResults, type EstimateAction, type EstimateState } from "@/engine/mechanics/estimate/reducer";
import { Handoff } from "./GameScreens";

interface Props {
  state: EstimateState;
  onAction: (action: EstimateAction) => void;
}

export function formatNumber(value: number, decimals: number, unit?: string): string {
  // Pas de séparateur de milliers pour une année (« 1995 », pas « 1 995 »).
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: decimals, useGrouping: unit !== "année" }).format(value);
}

/** Lit une saisie française : espaces ignorés, virgule acceptée. */
export function parseNumber(raw: string): number | null {
  const cleaned = raw.replace(/[\s  ]/g, "").replace(",", ".");
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) return null;
  return Number(cleaned);
}

/** Juste chiffre : chacun saisit son estimation en secret, puis révélation commune. */
export function EstimateRound({ state, onAction }: Props) {
  const playerId = state.order[state.turn];
  const player = state.players.find((p) => p.id === playerId)!;

  if (state.phase === "handoff") {
    return (
      <Handoff
        player={player}
        label={`Estimation ${state.turn + 1} sur ${state.order.length}`}
        hint="Les autres, on ne regarde pas : chacun écrit son chiffre en secret."
        onReady={() => onAction({ type: "begin_turn" })}
      />
    );
  }
  if (state.phase === "input") return <EstimateInput key={state.turn} state={state} onAction={onAction} playerName={player.name} />;
  return <EstimateReveal state={state} onAction={onAction} />;
}

function QuestionCard({ state }: { state: EstimateState }) {
  const q = state.question;
  return (
    <div className="rounded-[28px] bg-surface p-5 shadow-soft">
      <span className="inline-flex items-center gap-2 rounded-full bg-butter px-3 py-1.5 text-xs font-bold text-piece-ink">Juste chiffre</span>
      <h1 className="mt-3 font-display text-[26px] leading-[1.14] font-extrabold tracking-[-0.025em]">{q.prompt}</h1>
      {q.referenceDate && <p className="mt-2 text-sm text-muted">Valeur de référence : {q.referenceDate}.</p>}
    </div>
  );
}

function EstimateInput({ state, onAction, playerName }: Props & { playerName: string }) {
  const q = state.question;
  const inputId = useId();
  const [raw, setRaw] = useState("");
  const [error, setError] = useState<string | null>(null);
  const parsed = parseNumber(raw);
  const sliderValue = parsed !== null && parsed >= q.min && parsed <= q.max ? parsed : (q.min + q.max) / 2;
  const step = q.decimals > 0 ? 10 ** -q.decimals : Math.max(1, Math.round((q.max - q.min) / 1000));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (parsed === null) return setError("Écris un nombre.");
    if (parsed < q.min || parsed > q.max) return setError(`Entre ${formatNumber(q.min, q.decimals, q.unit)} et ${formatNumber(q.max, q.decimals, q.unit)}.`);
    onAction({ type: "submit", value: parsed });
  }

  return (
    <form onSubmit={submit} className="flex flex-1 flex-col" noValidate>
      <QuestionCard state={state} />
      <label htmlFor={inputId} className="mt-5 block text-sm font-bold">
        Ton estimation, {playerName}
      </label>
      <div className="mt-2 flex items-center gap-3 rounded-[22px] border-2 border-edge bg-surface px-4 focus-within:border-violet">
        <input
          id={inputId}
          value={raw}
          onChange={(e) => {
            setRaw(e.target.value);
            setError(null);
          }}
          inputMode={q.decimals > 0 ? "decimal" : "numeric"}
          autoComplete="off"
          autoFocus
          placeholder="0"
          aria-invalid={error ? true : undefined}
          className="min-h-16 min-w-0 flex-1 bg-transparent font-display text-4xl font-extrabold text-ink tabular-nums placeholder:text-muted/50 focus:outline-none"
          style={{ outline: "none" }}
        />
        <span className="shrink-0 text-base font-bold text-muted">{q.unit}</span>
      </div>
      <input
        type="range"
        min={q.min}
        max={q.max}
        step={step}
        value={sliderValue}
        onChange={(e) => {
          setRaw(String(Number(e.target.value)));
          setError(null);
        }}
        aria-label="Ajuster avec le curseur"
        className="mt-4 h-11 w-full cursor-pointer accent-(--violet)"
      />
      <div aria-hidden className="flex justify-between text-xs font-semibold text-muted">
        <span>{formatNumber(q.min, q.decimals, q.unit)}</span>
        <span>{formatNumber(q.max, q.decimals, q.unit)}</span>
      </div>
      <p role="status" className="mt-2 min-h-5 text-sm font-semibold">
        {error}
      </p>
      <div className="mt-auto pt-4">
        <Button type="submit" className="w-full">
          Valider et cacher <Icon name="check" />
        </Button>
      </div>
    </form>
  );
}

function EstimateReveal({ state, onAction }: Props) {
  const q = state.question;
  const results = estimateResults(state);
  const nameOf = (id: string) => state.players.find((p) => p.id === id)!;
  return (
    <section className="flex flex-1 flex-col" aria-labelledby="estimate-answer">
      <p className="text-sm font-bold text-muted">{q.prompt}</p>
      <motion.div
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.45, duration: 0.7 }}
        className="mt-3 rounded-[28px] bg-butter p-5 text-piece-ink shadow-piece"
      >
        <p className="text-sm font-bold">La bonne réponse</p>
        <h1 id="estimate-answer" className="font-display text-5xl leading-none font-black tracking-[-0.03em] tabular-nums">
          {formatNumber(q.answer, q.decimals, q.unit)} <span className="text-2xl">{q.unit}</span>
        </h1>
        {q.explanation && <p className="mt-2 text-[15px] leading-relaxed">{q.explanation}</p>}
      </motion.div>

      <ol className="mt-4 flex flex-col gap-2" aria-label="Estimations, de la plus proche à la plus lointaine">
        {results.map((r, i) => {
          const p = nameOf(r.playerId);
          return (
            <motion.li
              key={r.playerId}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.5 + i * 0.12 }}
              className="flex items-center gap-3 rounded-[20px] bg-surface p-2.5 pr-3 shadow-soft"
            >
              <span className="w-5 text-center text-sm font-extrabold text-muted">{r.rank}</span>
              <Token avatar={p.avatar} size={34} />
              <span className="min-w-0 flex-1 leading-tight">
                <span className="block truncate font-bold">{p.name}</span>
                <span className="block text-xs text-muted">
                  {r.distance === 0 ? "Pile poil !" : `À ${formatNumber(r.distance, q.decimals, q.unit)} ${q.unit}`}
                </span>
              </span>
              <span className="font-display font-extrabold tabular-nums">{formatNumber(r.guess, q.decimals, q.unit)}</span>
              {r.points > 0 && <span className="rounded-full bg-violet px-2 py-0.5 text-xs font-extrabold text-on-violet">+{r.points}</span>}
            </motion.li>
          );
        })}
      </ol>
      {q.sourceUrl && (
        <a href={q.sourceUrl} target="_blank" rel="noreferrer noopener" className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted underline underline-offset-4">
          Source : {q.sourceLabel ?? "en savoir plus"} <Icon name="external" size={14} />
        </a>
      )}
      <div className="mt-auto pt-5">
        <Button className="w-full" onClick={() => onAction({ type: "finish" })} autoFocus>
          Continuer <Icon name="arrowRight" />
        </Button>
      </div>
    </section>
  );
}
