"use client";

import { motion } from "motion/react";
import { Button } from "@/components/ui/Button";
import { DifficultySlider } from "@/components/ui/DifficultySlider";
import { Icon } from "@/components/ui/Icon";
import { Token, tokenColorClass } from "@/components/ui/Token";
import type { DifficultyLevel } from "@/content/select";
import { rankPlayers } from "@/engine/scoring/ranking";
import { collectiveScore, teamTotals, type PartyState } from "@/games/party";
import { getGame } from "@/games/registry";
import { GAME_TOKEN_COLOR } from "@/games/colors";
import { VARIANT_LABELS } from "@/games/fais-le-deviner/setup";

export function roundLabel(party: PartyState): string {
  return party.totalRounds === null ? `Manche ${party.roundIndex + 1}` : `Manche ${party.roundIndex + 1} sur ${party.totalRounds}`;
}

/* ─── Barre de partie ────────────────────────────────────────────────── */
export function PartyBar({ party, onMenu }: { party: PartyState; onMenu: () => void }) {
  const game = party.round ? getGame(party.round.gameId) : null;
  return (
    <header className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1 leading-tight">
        <div className="text-xs font-bold text-muted">{roundLabel(party)}</div>
        <div className="truncate font-display text-lg font-extrabold">{game?.meta.name ?? ""}</div>
      </div>
      <button type="button" onClick={onMenu} aria-label="Menu de la partie" className="press inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface shadow-soft">
        <Icon name="pause" strokeWidth={2.6} />
      </button>
    </header>
  );
}

/* ─── Révélation du jeu de la manche ─────────────────────────────────── */
const HOW_TO_HOLD: Record<string, string> = {
  quiz: "Le téléphone passe de main en main, une question chacun.",
  "info-intox": "Le téléphone reste au centre : une personne lit et valide pour tout le monde.",
  "juste-chiffre": "Le téléphone passe de main en main : chacun écrit son chiffre en secret.",
  "qui-suis-je": "À chaque personnage, un nouveau lecteur tient le téléphone et lit les indices.",
  "fais-le-deviner": "Le joueur actif garde le téléphone face à lui ; les autres devinent à voix haute.",
  imposteur: "Le téléphone passe de main en main pour découvrir son rôle en secret.",
  chronologie: "Le téléphone passe de main en main, une série chacun.",
  "la-majorite": "Le téléphone reste au centre : une personne lit et note les choix de chacun.",
};

export function PartyRoundIntro({ party, onStart }: { party: PartyState; onStart: () => void }) {
  const round = party.round!;
  const game = getGame(round.gameId);
  const isMix = party.settings.mode === "mix";
  return (
    <section className="flex flex-1 flex-col items-center justify-center text-center" aria-labelledby="round-title">
      <p className="text-sm font-bold text-muted">{roundLabel(party)}</p>
      <motion.div
        initial={isMix ? { rotateY: 180, scale: 0.85, opacity: 0 } : { y: 16, opacity: 0 }}
        animate={{ rotateY: 0, scale: 1, y: 0, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.35, duration: 0.9 }}
        className="mt-4 flex w-full max-w-sm flex-col items-center rounded-[32px] bg-surface px-6 py-9 shadow-soft"
      >
        <Token avatar={{ shape: game.meta.shape, color: GAME_TOKEN_COLOR[game.meta.color] }} size={84} drop delay={0.3} />
        {isMix && <p className="mt-6 text-sm font-bold text-violet">Le hasard a choisi…</p>}
        <h1 id="round-title" className={`${isMix ? "mt-1" : "mt-6"} font-display text-5xl leading-none font-black tracking-[-0.04em]`}>
          {game.meta.name}
        </h1>
        {round.gameId === "fais-le-deviner" && (
          <p className="mt-3 rounded-full bg-apricot px-4 py-1.5 text-sm font-bold text-piece-ink">Variante : {VARIANT_LABELS[round.state.variant].name}</p>
        )}
        <p className="mt-4 text-lg leading-snug font-semibold">
          {round.gameId === "fais-le-deviner" ? VARIANT_LABELS[round.state.variant].rule : game.meta.oneLineRule}
        </p>
        <p className="mt-3 text-sm text-muted">{HOW_TO_HOLD[game.id]}</p>
      </motion.div>
      <Button className="mt-8 w-full max-w-sm" onClick={onStart} autoFocus>
        C&apos;est parti <Icon name="arrowRight" />
      </Button>
    </section>
  );
}

/* ─── Classement des équipes ─────────────────────────────────────────── */
export function TeamStandings({ party }: { party: PartyState }) {
  const teams = party.teams ?? [];
  const totals = teamTotals({ teams, history: party.history });
  const sorted = teams.slice().sort((a, b) => totals[b.id] - totals[a.id]);
  const best = sorted.length ? totals[sorted[0].id] : 0;
  return (
    <ol className="flex flex-col gap-2" aria-label="Classement des équipes">
      {sorted.map((t) => (
        <motion.li layout key={t.id} className={`flex items-center gap-3 rounded-[22px] p-3 text-piece-ink shadow-piece ${tokenColorClass(GAME_TOKEN_COLOR[t.color])}`}>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block font-display text-lg font-extrabold">
              {t.name} {totals[t.id] === best && best > 0 ? "· en tête" : ""}
            </span>
            <span className="block truncate text-xs font-semibold">{t.memberIds.map((id) => party.players.find((p) => p.id === id)?.name).join(", ")}</span>
          </span>
          <span className="font-display text-2xl font-black tabular-nums">{totals[t.id]}</span>
        </motion.li>
      ))}
    </ol>
  );
}

/* ─── Score collectif (mode coopératif) ──────────────────────────────── */
export function CollectiveScore({ party }: { party: PartyState }) {
  const { score, max, perRound } = collectiveScore(party);
  const pct = max > 0 ? Math.round((score / max) * 100) : 0;
  return (
    <div className="rounded-[24px] bg-surface p-4 shadow-soft">
      <div className="flex items-baseline justify-between">
        <span className="text-sm font-bold">Score de la tablée</span>
        <span className="font-display text-2xl font-black tabular-nums">
          {score} <span className="text-base text-muted">/ {max}</span>
        </span>
      </div>
      <div className="mt-3 h-4 overflow-hidden rounded-full bg-table" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Pourcentage des points possibles">
        <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9, ease: "easeOut" }} className="h-full rounded-full bg-violet" />
      </div>
      <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Score collectif par manche">
        {perRound.map((v, i) => (
          <li key={i} className="rounded-full bg-table px-2.5 py-1 text-xs font-bold">
            {getGame(party.history[i].gameId).meta.name} · {v}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─── Entracte : scores après chaque manche ──────────────────────────── */
interface IntermissionProps {
  party: PartyState;
  onNext: () => void;
  onEnd: () => void;
  onDifficulty: (level: DifficultyLevel) => void;
}

export function Intermission({ party, onNext, onEnd, onDifficulty }: IntermissionProps) {
  const last = party.history[party.history.length - 1];
  const ranking = rankPlayers(party.players, party.totals);
  const best = Math.max(...Object.values(last.normalized));
  const roundWinners = party.players.filter((p) => best > 0 && last.normalized[p.id] === best);
  const game = getGame(last.gameId);
  return (
    <section className="flex flex-1 flex-col" aria-labelledby="intermission-title">
      <p className="text-sm font-bold text-muted">
        Fin de la manche {party.history.length}
        {party.totalRounds !== null ? ` sur ${party.totalRounds}` : ""} · {game.meta.name}
      </p>
      <h1 id="intermission-title" className="anim-fade-up mt-2 font-display text-[30px] leading-[1.08] font-extrabold tracking-[-0.03em]">
        {party.settings.participation === "coop"
          ? `La tablée marque ${collectiveScore(party).perRound.at(-1) ?? 0} points sur 100.`
          : roundWinners.length === 0
          ? "Manche blanche : personne n'a marqué."
          : roundWinners.length === 1
            ? `${roundWinners[0].name} remporte la manche.`
            : `Manche partagée : ${roundWinners.map((p) => p.name).join(", ")}.`}
      </h1>

      {party.settings.participation === "coop" ? (
        <div className="mt-5">
          <CollectiveScore party={party} />
        </div>
      ) : (party.teams ?? []).length > 0 ? (
        <div className="mt-5">
          <TeamStandings party={party} />
        </div>
      ) : null}

      <ol className={`mt-5 flex flex-col gap-2 ${party.settings.participation === "coop" ? "hidden" : ""}`} aria-label="Classement provisoire">
        {ranking.map((r) => (
          <motion.li layout key={r.player.id} className="flex items-center gap-3 rounded-[20px] bg-surface p-2.5 pr-3 shadow-soft">
            <span className="w-5 text-center text-sm font-extrabold text-muted">{r.rank}</span>
            <Token avatar={r.player.avatar} size={34} />
            <span className="min-w-0 flex-1 truncate font-bold">{r.player.name}</span>
            {(last.normalized[r.player.id] ?? 0) > 0 && (
              <motion.span initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="text-xs font-extrabold text-violet">
                +{last.normalized[r.player.id]}
              </motion.span>
            )}
            <span className="w-14 text-right font-display font-extrabold tabular-nums">{r.score}</span>
          </motion.li>
        ))}
      </ol>
      <p className="mt-2 px-1 text-xs text-muted">Chaque manche rapporte jusqu&apos;à 100 points : tous les jeux comptent autant.</p>

      <div className="mt-5">
        <DifficultySlider value={party.settings.difficulty} onChange={onDifficulty} compact />
        <p className="mt-1 text-xs text-muted">Le niveau s&apos;applique dès la prochaine manche.</p>
      </div>

      <div className="mt-auto flex flex-col gap-3 pt-6">
        <Button onClick={onNext} autoFocus>
          Manche suivante <Icon name="arrowRight" />
        </Button>
        <Button variant="ghost" size="md" onClick={onEnd}>
          Terminer la partie
        </Button>
      </div>
    </section>
  );
}
