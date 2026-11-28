"use client";

import { motion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Token } from "@/components/ui/Token";
import { revealPoints, type RevealAction, type RevealState } from "@/engine/mechanics/reveal/reducer";
import { Handoff } from "./GameScreens";

interface Props {
  state: RevealState;
  onAction: (action: RevealAction) => void;
}

/** Qui suis-je ? : un lecteur (tournant) lit les indices, les autres devinent à voix haute. */
export function WhoAmIRound({ state, onAction }: Props) {
  const card = state.cards[state.index];
  const reader = state.players.find((p) => p.id === state.readers[state.index])!;
  const label = `Personnage ${state.index + 1} sur ${state.cards.length}`;

  if (state.phase === "handoff") {
    return (
      <Handoff
        player={reader}
        label={`${label} · lecteur`}
        hint="Tu lis les indices à voix haute. Ne montre pas l'écran : la réponse y est écrite."
        onReady={() => onAction({ type: "begin" })}
      />
    );
  }

  if (state.phase === "reading") {
    const more = state.cluesShown < card.clues.length;
    const points = revealPoints(state.cluesShown, card.clues.length);
    const guessers = state.players.filter((p) => p.id !== reader.id);
    return (
      <section className="flex flex-1 flex-col" aria-labelledby="clues-title">
        <div className="rounded-[20px] bg-ink px-4 py-3 text-bg">
          <p className="text-xs font-bold opacity-80">Réponse secrète, ne la dis pas !</p>
          <p className="font-display text-xl font-extrabold">{card.answer}</p>
        </div>
        <h1 id="clues-title" className="mt-4 text-sm font-bold text-muted">
          {label} · lis l&apos;indice à voix haute
        </h1>
        <ol className="mt-2 flex flex-col gap-2">
          {card.clues.slice(0, state.cluesShown).map((clue, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className={`rounded-[20px] p-4 shadow-soft ${i === state.cluesShown - 1 ? "bg-surface" : "bg-surface/60 text-muted"}`}
            >
              <span className="text-xs font-extrabold text-violet">Indice {i + 1}</span>
              <p className="mt-0.5 font-display text-[19px] leading-snug font-bold">{clue}</p>
            </motion.li>
          ))}
        </ol>
        {more && (
          <Button variant="secondary" size="md" className="mt-3" onClick={() => onAction({ type: "next_clue" })}>
            Indice suivant ({state.cluesShown + 1}/{card.clues.length})
          </Button>
        )}

        <h2 className="mt-5 text-sm font-bold">
          Qui a trouvé en premier ? <span className="font-semibold text-violet">+{points} points</span>
        </h2>
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="Joueur ayant trouvé">
          {guessers.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onAction({ type: "found", playerId: p.id })}
                className="press flex min-h-12 items-center gap-2 rounded-full bg-surface py-1.5 pr-4 pl-1.5 font-bold shadow-soft"
              >
                <Token avatar={p.avatar} size={34} />
                {p.name}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-auto pt-5">
          <Button variant={more ? "ghost" : "primary"} size={more ? "md" : "lg"} className="w-full" onClick={() => onAction({ type: "nobody" })}>
            Personne n&apos;a trouvé
          </Button>
        </div>
      </section>
    );
  }

  const result = state.results[state.index]!;
  const winner = result.winnerId ? state.players.find((p) => p.id === result.winnerId) : null;
  const last = state.index + 1 >= state.cards.length;
  return (
    <section className="flex flex-1 flex-col" aria-labelledby="whoami-answer">
      <p className="text-sm font-bold text-muted">{label}</p>
      <motion.div
        initial={{ rotateY: 90, opacity: 0 }}
        animate={{ rotateY: 0, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.4, duration: 0.7 }}
        className="mt-3 rounded-[28px] bg-rose p-5 text-piece-ink shadow-piece"
      >
        <p className="text-sm font-bold">C&apos;était…</p>
        <h1 id="whoami-answer" className="font-display text-4xl leading-tight font-black tracking-[-0.03em]">
          {card.answer}
        </h1>
      </motion.div>
      <div className="mt-4 flex items-center gap-3 rounded-[22px] bg-surface p-4 shadow-soft">
        {winner ? (
          <>
            <Token avatar={winner.avatar} size={44} drop />
            <p className="text-[15px] leading-snug">
              <strong>{winner.name}</strong> trouve au {result.cluesShown === 1 ? "1er" : `${result.cluesShown}e`} indice :{" "}
              <strong className="text-violet">+{result.points} points</strong>
            </p>
          </>
        ) : (
          <p className="text-[15px]">Personne n&apos;a trouvé, même après {result.cluesShown} indice{result.cluesShown > 1 ? "s" : ""}.</p>
        )}
      </div>
      {card.sourceUrl && (
        <a href={card.sourceUrl} target="_blank" rel="noreferrer noopener" className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted underline underline-offset-4">
          Source : {card.sourceLabel ?? "en savoir plus"} <Icon name="external" size={14} />
        </a>
      )}
      <div className="mt-auto pt-5">
        <Button className="w-full" onClick={() => onAction({ type: "next" })} autoFocus>
          {last ? "Continuer" : "Personnage suivant"} <Icon name="arrowRight" />
        </Button>
      </div>
    </section>
  );
}
