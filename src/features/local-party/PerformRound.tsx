"use client";

import { motion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { TimerRing } from "@/components/ui/TimerRing";
import { Token } from "@/components/ui/Token";
import { currentCard, type PerformAction, type PerformState } from "@/engine/mechanics/perform/reducer";
import { VARIANT_LABELS } from "@/games/fais-le-deviner/setup";
import { Handoff } from "./GameScreens";

interface Props {
  state: PerformState;
  remainingMs: number | null;
  onAction: (action: PerformAction) => void;
}

/** Fais-le deviner : le joueur actif tient le téléphone face à lui et fait deviner les autres. */
export function PerformRound({ state, remainingMs, onAction }: Props) {
  const playerId = state.order[state.turn];
  const player = state.players.find((p) => p.id === playerId)!;
  const variant = VARIANT_LABELS[state.variant];
  const turn = state.turns[state.turn];

  if (state.phase === "handoff") {
    return (
      <Handoff
        player={player}
        label={`Tour ${state.turn + 1} sur ${state.order.length} · ${variant.name}`}
        hint={`C'est toi qui fais deviner. ${variant.rule} Tu as ${state.turnSeconds} secondes.`}
        onReady={() => onAction({ type: "begin" })}
      />
    );
  }

  if (state.phase === "active") {
    const card = currentCard(state);
    if (!card) return null;
    const paused = state.pausedRemainingMs !== null;
    return (
      <section className="flex flex-1 flex-col" aria-labelledby="perform-word">
        <div className="flex items-center justify-between">
          <div className="leading-tight">
            <p className="text-sm font-bold text-muted">{variant.name}</p>
            <p className="font-display text-lg font-extrabold">
              {turn.found.length} trouvé{turn.found.length > 1 ? "s" : ""}
            </p>
          </div>
          {remainingMs !== null && <TimerRing remainingMs={remainingMs} totalMs={state.turnSeconds * 1000} paused={paused} />}
        </div>
        <motion.div
          key={card.id}
          initial={{ rotateY: 90, opacity: 0 }}
          animate={{ rotateY: 0, opacity: 1 }}
          transition={{ type: "spring", bounce: 0.35, duration: 0.5 }}
          className="mt-4 flex flex-col items-center rounded-[32px] bg-surface px-5 py-8 text-center shadow-soft"
        >
          <span className="rounded-full bg-table px-3 py-1 text-xs font-bold">{card.category}</span>
          <h1 id="perform-word" className="mt-4 font-display text-[44px] leading-[1.02] font-black tracking-[-0.03em] break-words">
            {card.word}
          </h1>
          {state.variant === "taboo" && (
            <div className="mt-5 w-full">
              <p className="text-xs font-extrabold tracking-wide text-muted uppercase">Mots interdits</p>
              <ul className="mt-2 flex flex-wrap justify-center gap-1.5">
                {card.forbidden.map((w) => (
                  <li key={w} className="rounded-full bg-rose px-3 py-1.5 text-sm font-bold text-piece-ink line-through decoration-2">
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {state.variant === "mime" && <p className="mt-5 rounded-full bg-apricot px-4 py-1.5 text-sm font-bold text-piece-ink">Uniquement des gestes</p>}
        </motion.div>
        <div className="mt-auto grid grid-cols-[1fr_1.6fr] gap-3 pt-6">
          <Button variant="secondary" disabled={paused} onClick={() => onAction({ type: "pass" })}>
            {state.variant === "taboo" ? "Passer / Interdit" : "Passer"}
          </Button>
          <Button disabled={paused} onClick={() => onAction({ type: "found" })}>
            <Icon name="check" strokeWidth={3} /> Trouvé !
          </Button>
        </div>
      </section>
    );
  }

  // Récapitulatif du tour.
  const wordOf = (id: string) => state.deck.find((c) => c.id === id)?.word ?? id;
  const next = state.order[state.turn + 1];
  const nextPlayer = next ? state.players.find((p) => p.id === next) : null;
  return (
    <section className="flex flex-1 flex-col" aria-labelledby="perform-summary">
      <div className="flex items-center gap-3">
        <Token avatar={player.avatar} size={52} drop />
        <h1 id="perform-summary" className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.03em]">
          {player.name} fait deviner {turn.found.length} mot{turn.found.length > 1 ? "s" : ""} !
        </h1>
      </div>
      {turn.found.length + turn.passed.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2" aria-label="Cartes du tour">
          {turn.found.map((id) => (
            <li key={id} className="flex items-center gap-1.5 rounded-full bg-sage px-3 py-1.5 text-sm font-bold text-piece-ink">
              <Icon name="check" size={14} strokeWidth={3} /> {wordOf(id)}
            </li>
          ))}
          {turn.passed.map((id) => (
            <li key={id} className="rounded-full bg-table px-3 py-1.5 text-sm font-semibold text-muted line-through">
              {wordOf(id)}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto pt-6">
        <Button className="w-full" onClick={() => onAction({ type: "next" })} autoFocus>
          {nextPlayer ? `Au tour de ${nextPlayer.name}` : "Continuer"} <Icon name="arrowRight" />
        </Button>
      </div>
    </section>
  );
}
