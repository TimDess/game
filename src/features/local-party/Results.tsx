"use client";

import { motion } from "motion/react";
import { Button, LinkButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Token, tokenColorClass } from "@/components/ui/Token";
import type { AnswerState } from "@/engine/mechanics/answer/reducer";
import { computeQuizAwards } from "@/engine/scoring/awards";
import { rankPlayers, winners, type RankedPlayer } from "@/engine/scoring/ranking";

const PODIUM_HEIGHT: Record<number, number> = { 1: 176, 2: 128, 3: 96 };

interface Props {
  state: AnswerState;
  onRematch: () => void;
  onChangePlayers: () => void;
}

export function Results({ state, onRematch, onChangePlayers }: Props) {
  const ranking = rankPlayers(state.players, state.scores);
  const top = winners(ranking);
  const awards = computeQuizAwards(state);
  const nameOf = (id: string) => state.players.find((p) => p.id === id)?.name ?? "";

  // Podium : les trois premières places, affichées 2 · 1 · 3.
  const podium = ranking.slice(0, 3);
  const ordered = [podium[1], podium[0], podium[2]].filter((x): x is RankedPlayer => Boolean(x));
  const rest = ranking.slice(3);
  const correctCount = (playerId: string) =>
    state.turns.filter((t, i) => t.playerId === playerId && state.results[i]?.correct).length;
  const askedCount = (playerId: string) => state.turns.filter((t) => t.playerId === playerId).length;

  const title =
    top.length > 1
      ? `Victoire partagée entre ${top.map((t) => t.player.name).join(" et ")} !`
      : `Bravo ${top[0].player.name}, la tablée s'incline.`;

  return (
    <section className="flex flex-1 flex-col" aria-labelledby="results-title">
      <p className="text-sm font-bold text-muted">Partie terminée · {state.turns.length} questions</p>
      <h1 id="results-title" className="anim-fade-up mt-2 font-display text-[32px] leading-[1.06] font-extrabold tracking-[-0.035em]">
        {title}
      </h1>

      <ol aria-label="Podium" className="mt-6 flex items-end justify-center gap-2.5">
        {ordered.map((r, i) => {
          const height = PODIUM_HEIGHT[Math.min(r.rank, 3)] ?? 96;
          return (
            <li key={r.player.id} className="flex flex-1 flex-col items-center gap-2" aria-label={`${r.rank}${r.rank === 1 ? "er" : "e"} : ${r.player.name}, ${r.score} points`}>
              <motion.span initial={{ opacity: 0, scale: 0.3 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.8 + i * 0.15, type: "spring", bounce: 0.5 }}>
                <Token avatar={r.player.avatar} size={r.rank === 1 ? 58 : 46} />
              </motion.span>
              <span className="max-w-full truncate text-center text-sm font-extrabold">{r.player.name}</span>
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ delay: 0.1 + (2 - Math.min(r.rank, 3)) * 0.15, type: "spring", bounce: 0.25, duration: 0.9 }}
                style={{ height, transformOrigin: "bottom" }}
                className={`${tokenColorClass(r.player.avatar.color)} flex w-full flex-col items-center rounded-t-[22px] rounded-b-[10px] pt-3 text-piece-ink shadow-piece`}
              >
                <span aria-hidden className="font-display text-[34px] leading-none font-black">
                  {r.rank}
                </span>
                <span aria-hidden className="mt-1.5 font-display text-sm font-extrabold tabular-nums">
                  {r.score} pts
                </span>
              </motion.div>
            </li>
          );
        })}
      </ol>

      {awards.length > 0 && (
        <ul className="anim-fade-up mt-5 grid grid-cols-2 gap-2.5" style={{ animationDelay: "1.2s" }} aria-label="Distinctions">
          {awards.map((a) => (
            <li key={`${a.id}-${a.playerId}`} className="flex items-center gap-2.5 rounded-[22px] bg-surface p-3 shadow-soft">
              <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-butter text-piece-ink shadow-piece-sm">
                <Icon name="star" size={16} />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-[13px] font-extrabold">{a.title}</span>
                <span className="block truncate text-xs text-muted">
                  {nameOf(a.playerId)} · {a.detail}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <ol className="mt-3" aria-label="Classement complet">
        {[...podium, ...rest].map((r) => (
          <li key={r.player.id} className="flex items-center gap-3 border-b border-edge px-1 py-2.5">
            <span className="w-5 text-sm font-extrabold text-muted">{r.rank}</span>
            <Token avatar={r.player.avatar} size={28} />
            <span className="min-w-0 flex-1 truncate font-bold">{r.player.name}</span>
            <span className="text-sm text-muted">
              {correctCount(r.player.id)}/{askedCount(r.player.id)}
            </span>
            <span className="w-16 text-right font-display font-extrabold tabular-nums">{r.score}</span>
          </li>
        ))}
      </ol>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        <Button onClick={onRematch} autoFocus>
          La revanche s&apos;impose
        </Button>
        <div className="flex gap-3">
          <Button variant="secondary" size="md" className="flex-1" onClick={onChangePlayers}>
            Changer les joueurs
          </Button>
          <LinkButton href="/" variant="secondary" size="md" className="flex-1">
            Accueil
          </LinkButton>
        </div>
      </div>
    </section>
  );
}
