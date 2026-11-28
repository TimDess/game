"use client";

import { t } from "@/i18n";
import { motion } from "motion/react";
import { Button, LinkButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Token, tokenColorClass } from "@/components/ui/Token";
import { rankPlayers, winners, type RankedPlayer } from "@/engine/scoring/ranking";
import { collectiveScore, teamTotals, type PartyState } from "@/games/party";
import { computePartyAwards, roundsWon } from "@/games/partyAwards";
import { CollectiveScore, TeamStandings } from "./PartyScreens";

const PODIUM_HEIGHT: Record<number, number> = { 1: 176, 2: 128, 3: 96 };

interface Props {
  party: PartyState;
  onRematch: () => void;
  onChangePlayers: () => void;
}

export function Results({ party, onRematch, onChangePlayers }: Props) {
  const played = party.history.length;
  const ranking = rankPlayers(party.players, party.totals);
  const top = winners(ranking);
  const awards = computePartyAwards(party);
  const nameOf = (id: string) => party.players.find((p) => p.id === id)?.name ?? "";

  // Podium : les trois premières places, affichées 2 · 1 · 3.
  const podium = ranking.slice(0, 3);
  const ordered = [podium[1], podium[0], podium[2]].filter((x): x is RankedPlayer => Boolean(x));

  const participation = party.settings.participation ?? "solo";
  const teams = party.teams ?? [];
  const teamMode = participation === "teams" && teams.length > 0;
  const coop = participation === "coop";
  const tTotals = teamTotals({ teams, history: party.history });
  const bestTeam = Math.max(0, ...Object.values(tTotals));
  const winningTeams = teams.filter((team) => tTotals[team.id] === bestTeam);
  const collective = collectiveScore(party);

  let title: string;
  if (played === 0) title = t.results.endedEarly;
  else if (coop) title = t.results.coop(collective.score, collective.max);
  else if (teamMode) title = winningTeams.length > 1 ? t.results.teamsTie : t.results.teamWins(winningTeams[0].name);
  else title = top.length > 1 ? t.results.sharedWin(top.map((r) => r.player.name)) : t.results.winner(top[0].player.name);

  return (
    <section className="flex flex-1 flex-col" aria-labelledby="results-title">
      <p className="text-sm font-bold text-muted">
        {t.results.played(played)}
      </p>
      <h1 id="results-title" className="anim-fade-up mt-2 font-display text-[32px] leading-[1.06] font-extrabold tracking-[-0.035em]">
        {title}
      </h1>

      {played > 0 && coop && (
        <div className="mt-5">
          <CollectiveScore party={party} />
        </div>
      )}
      {played > 0 && teamMode && (
        <div className="mt-5">
          <TeamStandings party={party} />
          <h2 className="mt-5 text-sm font-bold">{t.results.bestPlayers}</h2>
        </div>
      )}
      {played > 0 && !coop && (
        <ol aria-label={t.results.podium} className="mt-6 flex items-end justify-center gap-2.5">
          {ordered.map((r, i) => {
            const height = PODIUM_HEIGHT[Math.min(r.rank, 3)] ?? 96;
            return (
              <li key={r.player.id} className="flex flex-1 flex-col items-center gap-2" aria-label={t.results.podiumPlace(r.rank, r.player.name, r.score)}>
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
                    {t.results.pts(r.score)}
                  </span>
                </motion.div>
              </li>
            );
          })}
        </ol>
      )}

      {awards.length > 0 && (
        <ul className="anim-fade-up mt-5 grid grid-cols-2 gap-2.5" style={{ animationDelay: "1.2s" }} aria-label={t.results.awards}>
          {awards.map((a) => (
            <li key={a.id} className="flex items-center gap-2.5 rounded-[22px] bg-surface p-3 shadow-soft">
              <span aria-hidden className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-butter text-piece-ink shadow-piece-sm">
                <Icon name="star" size={16} />
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block text-[13px] font-extrabold">{a.title}</span>
                <span className="block text-xs text-muted">
                  {nameOf(a.playerId)} · {a.detail}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}

      <ol className={`mt-3 ${coop ? "hidden" : ""}`} aria-label={t.results.fullRanking}>
        {ranking.map((r) => (
          <li key={r.player.id} className="flex items-center gap-3 border-b border-edge px-1 py-2.5">
            <span className="w-5 text-sm font-extrabold text-muted">{r.rank}</span>
            <Token avatar={r.player.avatar} size={28} />
            <span className="min-w-0 flex-1 truncate font-bold">{r.player.name}</span>
            <span className="text-xs text-muted">
              {t.results.roundsWon(roundsWon(party, r.player.id))}
            </span>
            <span className="w-14 text-right font-display font-extrabold tabular-nums">{r.score}</span>
          </li>
        ))}
      </ol>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        <Button onClick={onRematch} autoFocus>
          {t.results.rematch}
        </Button>
        <div className="flex gap-3">
          <Button variant="secondary" size="md" className="flex-1" onClick={onChangePlayers}>
            {t.results.changeSettings}
          </Button>
          <LinkButton href="/" variant="secondary" size="md" className="flex-1">
            {t.common.home}
          </LinkButton>
        </div>
      </div>
    </section>
  );
}
