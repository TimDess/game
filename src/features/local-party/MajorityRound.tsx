"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Token } from "@/components/ui/Token";
import type { PlayerId } from "@/engine/core/types";
import { pollOutcome, type PollAction, type PollState } from "@/engine/mechanics/poll/reducer";

interface Props {
  state: PollState;
  onAction: (action: PollAction) => void;
}

const OPTION_COLORS = ["bg-apricot", "bg-sky", "bg-rose", "bg-butter"] as const;
const fingers = (i: number) => `${i + 1} doigt${i > 0 ? "s" : ""}`;

/** La majorité : le téléphone reste au centre, chacun montre son choix avec les doigts. */
export function MajorityRound({ state, onAction }: Props) {
  const label = `Question ${state.index + 1} sur ${state.questions.length}`;
  if (state.phase === "question") return <Question key={state.index} state={state} onAction={onAction} label={label} />;
  return <MajorityReveal state={state} onAction={onAction} label={label} />;
}

function Question({ state, onAction, label }: Props & { label: string }) {
  const q = state.questions[state.index];
  const [votes, setVotes] = useState<Record<PlayerId, number>>({});
  const missing = state.players.filter((p) => votes[p.id] === undefined).length;

  return (
    <section className="flex flex-1 flex-col" aria-labelledby="poll-title">
      <p className="text-sm font-bold text-muted">{label}</p>
      <div className="anim-fade-up mt-3 rounded-[28px] bg-surface p-5 shadow-soft">
        <h1 id="poll-title" className="font-display text-[26px] leading-[1.14] font-extrabold tracking-[-0.025em]">
          {q.prompt}
        </h1>
        <ul className="mt-4 flex flex-col gap-2">
          {q.options.map((option, i) => (
            <li key={option} className="flex items-center gap-3">
              <span aria-hidden className={`${OPTION_COLORS[i]} inline-flex size-9 shrink-0 items-center justify-center rounded-full font-display font-extrabold text-piece-ink shadow-piece-sm`}>
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 text-[17px] leading-snug font-bold">{option}</span>
              <span className="shrink-0 text-xs font-semibold text-muted">{fingers(i)}</span>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 rounded-[18px] bg-table px-4 py-3 text-[15px] leading-snug">
        <strong>Lisez à voix haute.</strong> Chacun pense à ce que <em>la majorité</em> va choisir, puis au signal « 3, 2, 1 », tout le monde montre son choix avec les doigts.
      </p>

      <h2 className="mt-5 text-sm font-bold">Qui a montré quoi ?</h2>
      <ul className="mt-2 flex flex-col gap-2" aria-label="Choix de chaque joueur">
        {state.players.map((p) => (
          <li key={p.id} className="flex items-center gap-2 rounded-[20px] bg-surface p-2 shadow-soft">
            <Token avatar={p.avatar} size={30} />
            <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
            <span role="radiogroup" aria-label={`Choix de ${p.name}`} className="flex gap-1.5">
              {q.options.map((option, i) => {
                const on = votes[p.id] === i;
                return (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    aria-label={`${p.name} : ${option}`}
                    onClick={() => setVotes((prev) => ({ ...prev, [p.id]: i }))}
                    className={`press inline-flex size-11 items-center justify-center rounded-full font-display text-lg font-extrabold transition-colors ${on ? `${OPTION_COLORS[i]} text-piece-ink shadow-piece-sm ring-2 ring-ink` : "bg-table text-muted"}`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </span>
          </li>
        ))}
      </ul>

      <div className="mt-auto pt-6">
        <Button className="w-full" disabled={missing > 0} onClick={() => onAction({ type: "record", votes })}>
          {missing > 0 ? `Encore ${missing} choix à noter` : "Révéler la majorité"}
        </Button>
      </div>
    </section>
  );
}

function MajorityReveal({ state, onAction, label }: Props & { label: string }) {
  const q = state.questions[state.index];
  const votes = state.votes[state.index] ?? {};
  const { counts, majority } = pollOutcome(votes, q.options.length);
  const total = state.players.length;

  return (
    <section className="flex flex-1 flex-col" aria-labelledby="majority-verdict">
      <p className="text-sm font-bold text-muted">{label}</p>
      <p className="mt-2 text-[15px] leading-snug text-muted">« {q.prompt} »</p>
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.4, duration: 0.6 }}
        className={`mt-3 rounded-[28px] p-5 text-piece-ink shadow-piece ${majority === null ? "bg-butter" : "bg-mint"}`}
      >
        <p className="text-sm font-bold">{majority === null ? "Pas de majorité" : "La majorité a choisi"}</p>
        <h1 id="majority-verdict" className="font-display text-[32px] leading-tight font-black tracking-[-0.03em]">
          {majority === null ? "Égalité : personne ne marque." : q.options[majority]}
        </h1>
        {majority !== null && <p className="mt-1 text-[15px] font-semibold">Ceux qui ont suivi la tablée marquent 100 points.</p>}
      </motion.div>

      <ul className="mt-4 flex flex-col gap-2.5" aria-label="Répartition des choix">
        {q.options.map((option, i) => {
          const names = state.players.filter((p) => votes[p.id] === i);
          const pct = total > 0 ? Math.round((counts[i] / total) * 100) : 0;
          return (
            <li key={option} className={`rounded-[20px] bg-surface p-3 shadow-soft ${majority === i ? "ring-2 ring-violet" : ""}`}>
              <div className="flex items-center gap-2">
                <span aria-hidden className={`${OPTION_COLORS[i]} inline-flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-piece-ink`}>
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 font-bold">{option}</span>
                <span className="font-display font-extrabold tabular-nums">
                  {counts[i]} voix
                </span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-table" aria-hidden>
                <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.7, delay: 0.2 + i * 0.1 }} className={`h-full rounded-full ${OPTION_COLORS[i]}`} />
              </div>
              {names.length > 0 && (
                <p className="mt-1.5 text-sm text-muted">
                  {names.map((p) => p.name).join(", ")}
                  {majority === i && <span className="ml-1 font-extrabold text-violet">+100</span>}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-auto pt-5">
        <Button className="w-full" onClick={() => onAction({ type: "next" })} autoFocus>
          Continuer <Icon name="arrowRight" />
        </Button>
      </div>
    </section>
  );
}
