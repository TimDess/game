"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { orderPoints, type OrderAction, type OrderState } from "@/engine/mechanics/order/reducer";
import { Handoff } from "./GameScreens";

interface Props {
  state: OrderState;
  onAction: (action: OrderAction) => void;
}

/** Chronologie : chacun son tour, on touche les événements du plus ancien au plus récent. */
export function ChronoRound({ state, onAction }: Props) {
  const turn = state.turns[state.turnIndex];
  const player = state.players.find((p) => p.id === turn.playerId)!;
  const label = `Série ${state.turnIndex + 1} sur ${state.turns.length}`;

  if (state.phase === "handoff") {
    return <Handoff player={player} label={label} hint="Les autres peuvent regarder, mais on ne souffle pas !" onReady={() => onAction({ type: "begin_turn" })} />;
  }
  if (state.phase === "ordering") return <Ordering key={state.turnIndex} state={state} onAction={onAction} label={label} playerName={player.name} />;
  return <ChronoReveal state={state} onAction={onAction} label={label} playerName={player.name} />;
}

function Ordering({ state, onAction, label, playerName }: Props & { label: string; playerName: string }) {
  const set = state.turns[state.turnIndex].set;
  // picks[k] = indice de l'événement placé au rang k (0 = le plus ancien).
  const [picks, setPicks] = useState<number[]>([]);
  const complete = picks.length === set.events.length;
  const toggle = (eventIndex: number) =>
    setPicks((prev) => {
      if (prev.includes(eventIndex)) return prev.filter((i) => i !== eventIndex);
      const next = [...prev, eventIndex];
      // Le dernier événement restant se place tout seul.
      if (next.length === set.events.length - 1) {
        const last = set.presented.find((i) => !next.includes(i));
        if (last !== undefined) next.push(last);
      }
      return next;
    });

  return (
    <section className="flex flex-1 flex-col" aria-labelledby="chrono-title">
      <p className="text-sm font-bold text-muted">
        {label} · {playerName}
      </p>
      <div className="anim-fade-up mt-3 rounded-[28px] bg-surface p-5 shadow-soft">
        <span className="inline-flex items-center gap-2 rounded-full bg-peach px-3 py-1.5 text-xs font-bold text-piece-ink">Chronologie</span>
        <h1 id="chrono-title" className="mt-3 font-display text-[24px] leading-[1.15] font-extrabold tracking-[-0.025em]">
          {set.prompt}
        </h1>
        <p className="mt-2 text-sm text-muted">Touche d&apos;abord le plus ancien. Touche à nouveau pour retirer.</p>
      </div>

      <ul className="mt-4 flex flex-col gap-2.5" aria-label="Événements à ranger">
        {set.presented.map((eventIndex) => {
          const rank = picks.indexOf(eventIndex);
          const placed = rank >= 0;
          return (
            <li key={eventIndex}>
              <button
                type="button"
                aria-pressed={placed}
                aria-label={`${set.events[eventIndex].label}${placed ? `, placé en position ${rank + 1}` : ""}`}
                onClick={() => toggle(eventIndex)}
                className={`press flex min-h-[60px] w-full items-center gap-3 rounded-[22px] py-2.5 pr-4 pl-2.5 text-left text-[17px] font-bold shadow-soft transition-colors ${placed ? "bg-violet text-on-violet" : "bg-surface text-ink"}`}
              >
                <span
                  aria-hidden
                  className={`inline-flex size-10 shrink-0 items-center justify-center rounded-[18%] font-display text-lg font-extrabold ${placed ? "bg-on-violet text-violet" : "border-2 border-dashed border-edge text-muted"}`}
                >
                  {placed ? rank + 1 : ""}
                </span>
                <span className="min-w-0 flex-1 leading-snug">{set.events[eventIndex].label}</span>
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto flex flex-col gap-2 pt-6">
        <Button className="w-full" disabled={!complete} onClick={() => onAction({ type: "submit", order: picks })}>
          {complete ? "Valider mon ordre" : `Encore ${set.events.length - picks.length} à placer`}
        </Button>
        {picks.length > 0 && (
          <Button variant="ghost" size="md" onClick={() => setPicks([])}>
            Recommencer
          </Button>
        )}
      </div>
    </section>
  );
}

function ChronoReveal({ state, onAction, label, playerName }: Props & { label: string; playerName: string }) {
  const set = state.turns[state.turnIndex].set;
  const answer = state.answers[state.turnIndex] ?? [];
  const points = orderPoints(answer);
  const nextTurn = state.turns[state.turnIndex + 1];
  const nextPlayer = nextTurn ? state.players.find((p) => p.id === nextTurn.playerId) : null;
  const headline = points === 100 ? "Tout juste !" : points === 0 ? "Le temps s'est emmêlé." : `${answer.filter((v, i) => v === i).length} sur ${set.events.length} à la bonne place`;

  return (
    <section className="flex flex-1 flex-col" aria-labelledby="chrono-verdict">
      <p className="text-sm font-bold text-muted">
        {label} · {playerName}
      </p>
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.4, duration: 0.6 }}
        className={`mt-3 rounded-[28px] p-5 text-piece-ink shadow-piece ${points === 100 ? "bg-sage" : "bg-peach"}`}
      >
        <h1 id="chrono-verdict" className="font-display text-[30px] leading-tight font-black tracking-[-0.03em]">
          {headline}
        </h1>
        <p className="mt-1 text-[15px] font-semibold">
          {playerName} marque {points} point{points > 1 ? "s" : ""}.
        </p>
      </motion.div>

      <ol className="mt-4 flex flex-col gap-2" aria-label="Le bon ordre">
        {set.events.map((event, i) => {
          const ok = answer[i] === i;
          const guessedRank = answer.indexOf(i);
          return (
            <motion.li
              key={i}
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 + i * 0.12 }}
              className="flex items-center gap-3 rounded-[20px] bg-surface p-2.5 pr-3 shadow-soft"
            >
              <span className="w-14 shrink-0 text-center leading-none">
                <span className="block font-display text-lg font-black tabular-nums">{Math.abs(event.year)}</span>
                {event.year < 0 && <span className="block text-[11px] font-bold text-muted">av. J.-C.</span>}
              </span>
              <span className="min-w-0 flex-1 leading-snug font-bold">{event.label}</span>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-extrabold ${ok ? "bg-sage text-piece-ink" : "bg-rose text-piece-ink"}`}
              >
                {ok ? <Icon name="check" size={14} strokeWidth={3} /> : null}
                {ok ? "bien placé" : `placé ${guessedRank + 1}e`}
              </span>
            </motion.li>
          );
        })}
      </ol>
      {set.explanation && <p className="mt-3 text-sm text-muted">{set.explanation}</p>}
      {set.sourceUrl && (
        <a href={set.sourceUrl} target="_blank" rel="noreferrer noopener" className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted underline underline-offset-4">
          Source : {set.sourceLabel ?? "en savoir plus"} <Icon name="external" size={14} />
        </a>
      )}
      <div className="mt-auto pt-5">
        <Button className="w-full" onClick={() => onAction({ type: "next" })} autoFocus>
          {nextPlayer ? `Au tour de ${nextPlayer.name}` : "Continuer"} <Icon name="arrowRight" />
        </Button>
      </div>
    </section>
  );
}
