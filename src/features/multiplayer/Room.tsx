"use client";

import { motion } from "motion/react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DifficultySlider } from "@/components/ui/DifficultySlider";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/ui/Pill";
import { TimerRing } from "@/components/ui/TimerRing";
import { Token, tokenColorClass } from "@/components/ui/Token";
import { rankPlayers } from "@/engine/scoring/ranking";
import { useNow } from "@/features/local-party/useNow";
import { GAME_TOKEN_COLOR } from "@/games/colors";
import { MULTI_GAME_IDS, MULTI_GAMES, type MultiGameId } from "@/games/multi/rules";
import { getGame } from "@/games/registry";
import { t } from "@/i18n";
import { formatRoomCode } from "@/multiplayer/code";
import { MIX_ROUNDS, ROOM_LENGTHS, ROOM_LIMITS, ROOM_TIMERS, type RoomAction, type RoomPublicView, type RoundPublicView } from "@/multiplayer/room";
import type { Snapshot } from "@/multiplayer/service";
import { errorMessage } from "./api";
import { BlindAnswer, BlindReveal, ChronoAnswer, ChronoReveal, DjPanel, EstimateAnswer, EstimateReveal, InfoAnswer, InfoReveal, PollAnswer, PollReveal, QuizAnswer, QuizReveal, SoundAnswer, SoundReveal } from "./RoundBodies";
import { useRoom, type ConnectionStatus } from "./useRoom";

type Act = (a: RoomAction) => Promise<{ ok: boolean }>;
type PlayerView = RoomPublicView["players"][number];

interface Props {
  code: string;
  initial: Snapshot;
  onLeave: () => void;
}

/** Écran d'un salon : salon d'attente, manches, entractes et résultats, tous pilotés par le serveur. */
export function Room({ code, initial, onLeave }: Props) {
  const { snapshot, status, online, offset, act } = useRoom(code, initial);
  const [error, setError] = useState<string | null>(null);
  if (!snapshot) return null;
  const { view, me } = snapshot;
  const myId = me.me;
  const isHost = view.hostId === myId;
  const hostName = view.players.find((p) => p.id === view.hostId)?.name ?? "";

  const run: Act = async (action) => {
    setError(null);
    const r = await act(action);
    if (!r.ok) setError(errorMessage(r.error, "detail" in r ? r.detail : undefined));
    return r;
  };
  const leave = async () => {
    await act({ type: "leave" });
    onLeave();
  };

  return (
    <div className="flex flex-1 flex-col">
      <ConnectionBadge status={status} />
      {view.status === "lobby" && <Lobby view={view} myId={myId} isHost={isHost} hostName={hostName} online={online} onAct={run} onLeave={leave} />}
      {view.status === "playing" && view.round && (
        <RoundScreen key={`${view.roundIndex}-${view.round.index}`} view={view} round={view.round} mine={me.mine} dj={me.dj} myId={myId} isHost={isHost} hostName={hostName} offset={offset} onAct={run} />
      )}
      {view.status === "intermission" && <Intermission view={view} isHost={isHost} hostName={hostName} onAct={run} />}
      {view.status === "finished" && <Results view={view} isHost={isHost} hostName={hostName} onAct={run} onLeave={leave} />}
      {error && (
        <p role="alert" className="mt-3 rounded-[18px] bg-table px-4 py-3 text-sm font-semibold">
          {error}
        </p>
      )}
    </div>
  );
}

function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  const tone = status === "live" ? "bg-mint" : status === "offline" ? "bg-rose" : "bg-butter";
  return (
    <p className="mb-3 flex items-center gap-2 self-end rounded-full bg-surface px-3 py-1 text-xs font-bold shadow-soft" aria-live="polite">
      <span aria-hidden className={`size-2.5 rounded-full ${tone}`} />
      {t.multi.connection[status]}
    </p>
  );
}

const card = (checked: boolean) =>
  `press flex w-full items-center gap-3 rounded-[20px] border-2 bg-table p-2.5 text-left ${checked ? "border-violet" : "border-transparent"}`;

/* ─── Salon d'attente ─────────────────────────────────────────────────── */
function Lobby({ view, myId, isHost, hostName, online, onAct, onLeave }: { view: RoomPublicView; myId: string; isHost: boolean; hostName: string; online: Set<string> | null; onAct: Act; onLeave: () => void }) {
  const [qr, setQr] = useState("");
  const [copied, setCopied] = useState(false);
  const players = view.players.filter((p) => !p.left);
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/salon?code=${view.code}`;
  const s = view.settings;
  const minForMode = s.mode === "mix" ? ROOM_LIMITS.minPlayers : MULTI_GAMES[s.mode].minPlayers;
  const canStart = players.length >= Math.max(ROOM_LIMITS.minPlayers, minForMode);

  useEffect(() => {
    if (link) void QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M" }).then(setQr);
  }, [link]);

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: t.multi.title, text: t.multi.shareText(formatRoomCode(view.code)), url: link });
        return;
      } catch {
        /* partage annulé : on copie le lien */
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  const lengthHint = s.mode === "mix" ? t.multi.lengthHintMix(MIX_ROUNDS[s.length]) : t.multi.lengthHintGame(MULTI_GAMES[s.mode].count(s.length, false));

  return (
    <section className="flex flex-col gap-4" aria-labelledby="lobby-title">
      <h1 id="lobby-title" className="font-display text-[30px] leading-tight font-extrabold tracking-[-0.03em]">
        {t.multi.lobbyTitle}
      </h1>
      <div className="flex items-center gap-4 rounded-[28px] bg-surface p-4 shadow-soft">
        <div role="img" aria-label={t.multi.qrLabel(formatRoomCode(view.code))} className="size-32 shrink-0 overflow-hidden rounded-[18px] bg-white p-1.5 [&_svg]:size-full" dangerouslySetInnerHTML={{ __html: qr }} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-muted">{t.multi.codeLabel}</p>
          <p className="font-display text-[32px] leading-none font-black tracking-[0.08em]">{formatRoomCode(view.code)}</p>
          <p className="mt-2 text-xs text-muted">{t.multi.shareHint}</p>
          <Button size="md" variant="secondary" className="mt-2" onClick={() => void share()}>
            {copied ? t.multi.copied : t.multi.share}
          </Button>
        </div>
      </div>

      <div>
        <h2 className="mb-2 px-1 text-sm font-bold">{t.multi.players(players.length)}</h2>
        <ul className="flex flex-col gap-2" aria-label={t.multi.players(players.length)}>
          {players.map((p) => {
            const isOnline = online === null || online.has(p.id);
            return (
              <li key={p.id} className="flex items-center gap-3 rounded-[20px] bg-surface p-2.5 pr-3 shadow-soft">
                <Token avatar={p.avatar} size={36} drop />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate font-bold">
                    {p.name}
                    {p.id === myId ? ` (${t.multi.you})` : ""}
                  </span>
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    <span aria-hidden className={`size-2 rounded-full ${isOnline ? "bg-sage" : "bg-edge"}`} />
                    {isOnline ? t.multi.online : t.multi.away}
                    {p.id === view.hostId ? ` · ${t.multi.host}` : ""}
                  </span>
                </span>
                {isHost && p.id !== myId && (
                  <button type="button" onClick={() => void onAct({ type: "transfer_host", to: p.id })} aria-label={t.multi.makeHost(p.name)} className="press inline-flex size-11 items-center justify-center rounded-full text-muted">
                    <Icon name="star" size={18} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {isHost ? (
        <section className="flex flex-col gap-3 rounded-[24px] bg-surface p-4 shadow-soft" aria-label={t.multi.settings}>
          <h2 className="text-sm font-bold">{t.multi.settings}</h2>
          <div role="radiogroup" aria-label={t.multi.mode} className="flex flex-col gap-2">
            <button type="button" role="radio" aria-checked={s.mode === "mix"} onClick={() => void onAct({ type: "update_settings", settings: { mode: "mix" } })} className={card(s.mode === "mix")}>
              <Token avatar={{ shape: "round", color: "lilac" }} size={30} />
              <span className="min-w-0 leading-tight">
                <span className="block font-display font-extrabold">{t.multi.modeMix}</span>
                <span className="block text-xs text-muted">{t.multi.modeMixHint}</span>
              </span>
            </button>
            {MULTI_GAME_IDS.map((id) => {
              const g = getGame(id);
              const min = MULTI_GAMES[id].minPlayers;
              return (
                <button key={id} type="button" role="radio" aria-checked={s.mode === id} onClick={() => void onAct({ type: "update_settings", settings: { mode: id } })} className={card(s.mode === id)}>
                  <Token avatar={{ shape: g.meta.shape, color: GAME_TOKEN_COLOR[g.meta.color] }} size={30} />
                  <span className="min-w-0 leading-tight">
                    <span className="block font-display font-extrabold">{g.meta.name}</span>
                    <span className="block text-xs text-muted">{players.length < min ? t.multi.minPlayersGame(min) : g.meta.tagline}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-xs font-bold text-muted">{t.multi.length}</p>
          <Segmented label={t.multi.length} value={s.length} options={ROOM_LENGTHS.map((l) => ({ value: l, label: t.multi.lengths[l] }))} onChange={(length) => void onAct({ type: "update_settings", settings: { length } })} />
          <p className="px-1 text-xs text-muted">{lengthHint}</p>
          <p className="text-xs font-bold text-muted">{t.multi.participation}</p>
          <Segmented
            label={t.multi.participation}
            value={s.participation}
            options={(["solo", "teams", "coop"] as const).map((v) => ({ value: v, label: t.multi.participations[v] }))}
            onChange={(participation) => void onAct({ type: "update_settings", settings: { participation } })}
          />
          {s.participation === "teams" && players.length < 4 && <p className="px-1 text-xs font-semibold">{t.multi.teamsMin}</p>}
          {s.participation === "coop" && <p className="px-1 text-xs text-muted">{t.multi.coopHint}</p>}
          <p className="text-xs font-bold text-muted">{t.multi.timer}</p>
          <Segmented
            label={t.multi.timer}
            value={s.timerSeconds === null ? "off" : String(s.timerSeconds)}
            options={[...ROOM_TIMERS.map((v) => ({ value: String(v), label: t.multi.seconds(v) })), { value: "off", label: t.multi.timerOff }]}
            onChange={(v) => void onAct({ type: "update_settings", settings: { timerSeconds: v === "off" ? null : (Number(v) as 15 | 20 | 30) } })}
          />
          <DifficultySlider value={s.difficulty} onChange={(difficulty) => void onAct({ type: "update_settings", settings: { difficulty } })} compact />
        </section>
      ) : (
        <p className="rounded-[18px] bg-table px-4 py-3 text-[15px] font-semibold">{t.multi.waitingHost(hostName)}</p>
      )}

      <div className="mt-auto flex flex-col gap-2 pt-2">
        {isHost && (
          <>
            {!canStart && <p className="text-center text-sm font-semibold text-muted">{players.length < ROOM_LIMITS.minPlayers ? t.multi.needPlayers : t.multi.minPlayersGame(minForMode)}</p>}
            <Button className="w-full" disabled={!canStart} onClick={() => void onAct({ type: "start" })}>
              {t.multi.start(players.length)}
            </Button>
          </>
        )}
        <Button variant="ghost" size="md" onClick={onLeave}>
          {t.multi.leave}
        </Button>
      </div>
    </section>
  );
}

/* ─── Manche : question puis révélation ───────────────────────────────── */
function RoundScreen({ view, round, mine, dj, myId, isHost, hostName, offset, onAct }: { view: RoomPublicView; round: RoundPublicView; mine: unknown; dj: unknown; myId: string; isHost: boolean; hostName: string; offset: number; onAct: Act }) {
  const players = view.players.filter((p) => !p.left);
  const asking = round.phase === "question";
  const now = useNow(asking && round.deadline !== null);
  const remaining = round.deadline !== null && now > 0 ? Math.max(0, round.deadline - (now + offset)) : null;
  const closeSent = useRef(false);
  const [pending, setPending] = useState<unknown>(null);
  const myAnswer = mine ?? pending;
  const answered = myAnswer !== null && myAnswer !== undefined;
  const game = getGame(round.gameId);
  // Blind test : l'organisateur est le DJ, il ne répond pas.
  const isDj = round.gameId === "blind-test" && isHost;
  const lastItem = round.index + 1 >= round.total;
  const lastRound = view.roundIndex + 1 >= view.totalRounds;

  // Fin du chrono : n'importe quel téléphone demande la clôture, le serveur vérifie l'heure (une seule fois).
  useEffect(() => {
    if (asking && remaining === 0 && !closeSent.current) {
      closeSent.current = true;
      void onAct({ type: "close" });
    }
  }, [asking, remaining, onAct]);

  async function submit(value: unknown) {
    if (answered) return;
    setPending(value);
    const r = await onAct({ type: "submit", value });
    if (!r.ok) setPending(null);
  }

  const bodyProps = { item: round.item, mine: myAnswer, disabled: !asking || answered, onSubmit: submit };
  const revealProps = round.reveal ? { item: round.item, reveal: round.reveal, players, myId } : null;
  const answeredCount = round.answeredIds.filter((id) => round.activeIds.includes(id)).length;

  return (
    <section className="flex flex-1 flex-col" aria-label={game.meta.name}>
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 leading-tight">
          <p className="truncate text-xs font-bold text-muted">
            {[t.multi.roundOf(view.roundIndex + 1, view.totalRounds), game.meta.name].filter(Boolean).join(" · ")}
          </p>
          <p className="text-sm font-bold">
            {t.multi.itemOf(round.index + 1, round.total)} · {t.multi.answered(answeredCount, round.activeIds.length)}
          </p>
        </div>
        {asking && remaining !== null && round.timerSeconds !== null && <TimerRing remainingMs={remaining} totalMs={round.timerSeconds * 1000} size={64} />}
      </div>

      <div className="mt-3 flex flex-col">
        {round.gameId === "quiz" && (revealProps ? <QuizReveal {...revealProps} mine={myAnswer} /> : <QuizAnswer {...bodyProps} />)}
        {round.gameId === "info-intox" && (revealProps ? <InfoReveal {...revealProps} /> : <InfoAnswer {...bodyProps} />)}
        {round.gameId === "juste-chiffre" && (revealProps ? <EstimateReveal {...revealProps} /> : <EstimateAnswer {...bodyProps} />)}
        {round.gameId === "la-majorite" && (revealProps ? <PollReveal {...revealProps} /> : <PollAnswer {...bodyProps} />)}
        {round.gameId === "chronologie" && (revealProps ? <ChronoReveal {...revealProps} mine={myAnswer} /> : <ChronoAnswer {...bodyProps} />)}
        {round.gameId === "reconnais-le-son" && (revealProps ? <SoundReveal {...revealProps} /> : <SoundAnswer {...bodyProps} />)}
        {round.gameId === "blind-test" && (revealProps ? <BlindReveal {...revealProps} /> : isDj ? <DjPanel dj={dj} /> : <BlindAnswer {...bodyProps} />)}
      </div>

      {asking ? (
        <div className="mt-4 text-center" aria-live="polite">
          {isDj && <p className="font-semibold text-muted">{t.multi.djWaiting}</p>}
          {answered && (
            <p className="font-bold">
              <Icon name="check" size={16} strokeWidth={3} className="mr-1 inline text-violet" />
              {t.multi.youAnswered} · <span className="text-muted">{t.multi.waitOthers}</span>
            </p>
          )}
          <ul className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label={t.multi.players(players.length)}>
            {players.map((p) => (
              <li key={p.id} className={`transition-opacity ${round.answeredIds.includes(p.id) ? "opacity-100" : "opacity-30"}`} title={p.name}>
                <Token avatar={p.avatar} size={28} />
              </li>
            ))}
          </ul>
          {isHost && (
            <Button variant="ghost" size="md" className="mt-3" onClick={() => void onAct({ type: "force_close" })}>
              {t.multi.closeNow}
            </Button>
          )}
        </div>
      ) : (
        round.reveal && <RoundScores round={round} players={players} />
      )}

      <div className="mt-auto pt-5">
        {!asking &&
          (isHost ? (
            <Button className="w-full" onClick={() => void onAct({ type: "next" })} autoFocus>
              {lastItem ? (lastRound ? t.multi.finish : t.multi.nextRound) : t.multi.next} <Icon name="arrowRight" />
            </Button>
          ) : (
            <p className="text-center text-sm font-semibold text-muted">{t.multi.waitHostNext(hostName)}</p>
          ))}
      </div>
    </section>
  );
}

function RoundScores({ round, players }: { round: RoundPublicView; players: PlayerView[] }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-4">
      <h2 className="text-sm font-bold">{t.multi.ranking}</h2>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {rankPlayers(players, round.scores).map((r) => {
          const gained = round.reveal?.points[r.player.id] ?? 0;
          return (
            <li key={r.player.id} className="flex items-center gap-2.5 rounded-[18px] bg-surface p-2 pr-3 shadow-soft">
              <Token avatar={r.player.avatar} size={28} />
              <span className="min-w-0 flex-1 truncate font-bold">{r.player.name}</span>
              {gained > 0 && <span className="text-xs font-extrabold text-violet">{t.multi.gained(gained)}</span>}
              <span className="w-12 text-right font-display font-extrabold tabular-nums">{r.score}</span>
            </li>
          );
        })}
      </ul>
    </motion.div>
  );
}

/* ─── Classements de partie (individuel, équipes, tous ensemble) ──────── */
function Standings({ view }: { view: RoomPublicView }) {
  const players = view.players.filter((p) => !p.left);
  if (view.settings.participation === "coop") {
    const { score, max } = view.collective;
    const pct = max > 0 ? Math.round((score / max) * 100) : 0;
    return (
      <div className="rounded-[24px] bg-surface p-4 shadow-soft">
        <p className="font-bold">{t.multi.collectiveTitle(score, max)}</p>
        <div className="mt-3 h-4 overflow-hidden rounded-full bg-table" aria-hidden>
          <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.9 }} className="h-full rounded-full bg-violet" />
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {view.teams.length > 0 && (
        <ol className="flex flex-col gap-2" aria-label={t.multi.teamsTitle}>
          {view.teams
            .slice()
            .sort((a, b) => (view.teamTotals[b.id] ?? 0) - (view.teamTotals[a.id] ?? 0))
            .map((team) => (
              <li key={team.id} className={`flex items-center gap-3 rounded-[22px] p-3 text-piece-ink shadow-piece ${tokenColorClass(GAME_TOKEN_COLOR[team.color])}`}>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block font-display text-lg font-extrabold">{team.name}</span>
                  <span className="block truncate text-xs font-semibold">{team.memberIds.map((id) => view.players.find((p) => p.id === id)?.name).join(", ")}</span>
                </span>
                <span className="font-display text-2xl font-black tabular-nums">{view.teamTotals[team.id] ?? 0}</span>
              </li>
            ))}
        </ol>
      )}
      <ol className="flex flex-col gap-2" aria-label={t.multi.ranking}>
        {rankPlayers(players, view.totals).map((r, i) => (
          <motion.li
            key={r.player.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 + i * 0.08 }}
            className={`flex items-center gap-3 rounded-[20px] p-2.5 pr-3 shadow-soft ${r.rank === 1 ? "bg-butter text-piece-ink" : "bg-surface"}`}
          >
            <span className="w-5 text-center text-sm font-extrabold">{r.rank}</span>
            <Token avatar={r.player.avatar} size={34} />
            <span className="min-w-0 flex-1 truncate font-bold">{r.player.name}</span>
            <span className="font-display text-lg font-extrabold tabular-nums">{r.score}</span>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

function Intermission({ view, isHost, hostName, onAct }: { view: RoomPublicView; isHost: boolean; hostName: string; onAct: Act }) {
  const last = view.history.at(-1);
  const game = last ? getGame(last.gameId as MultiGameId).meta.name : "";
  return (
    <section className="flex flex-1 flex-col" aria-labelledby="intermission-title">
      <p className="text-sm font-bold text-muted">{t.multi.roundOf(view.history.length, view.totalRounds)}</p>
      <h1 id="intermission-title" className="mt-1 font-display text-[28px] leading-tight font-extrabold tracking-[-0.03em]">
        {t.multi.intermissionTitle(game)}
      </h1>
      <div className="mt-4">
        <Standings view={view} />
      </div>
      {view.settings.mode === "mix" && <p className="mt-3 px-1 text-sm text-muted">{t.multi.nextGameIs}</p>}
      <div className="mt-auto pt-5">
        {isHost ? (
          <Button className="w-full" onClick={() => void onAct({ type: "next_round" })} autoFocus>
            {t.multi.nextRound} <Icon name="arrowRight" />
          </Button>
        ) : (
          <p className="text-center text-sm font-semibold text-muted">{t.multi.waitNextRound(hostName)}</p>
        )}
      </div>
    </section>
  );
}

function Results({ view, isHost, hostName, onAct, onLeave }: { view: RoomPublicView; isHost: boolean; hostName: string; onAct: Act; onLeave: () => void }) {
  const players = view.players.filter((p) => !p.left);
  const ranking = rankPlayers(players, view.totals);
  const top = ranking.filter((r) => r.rank === 1);
  const bestTeam = Math.max(0, ...Object.values(view.teamTotals));
  const winningTeams = view.teams.filter((team) => (view.teamTotals[team.id] ?? 0) === bestTeam);
  let title: string;
  if (view.settings.participation === "coop") title = t.multi.collectiveTitle(view.collective.score, view.collective.max);
  else if (view.teams.length > 0) title = t.multi.resultsTeam(winningTeams.length === 1 ? winningTeams[0].name : null);
  else title = t.multi.resultsTitle(top.length === 1 ? top[0].player.name : null);
  return (
    <section className="flex flex-1 flex-col" aria-labelledby="multi-results">
      <p className="text-sm font-bold text-muted">{t.multi.resultsSubRounds(view.history.length)}</p>
      <h1 id="multi-results" className="anim-fade-up mt-1 font-display text-[32px] leading-[1.06] font-extrabold tracking-[-0.035em]">
        {title}
      </h1>
      <div className="mt-5">
        <Standings view={view} />
      </div>
      <div className="mt-auto flex flex-col gap-2 pt-6">
        {isHost ? (
          <>
            <Button className="w-full" onClick={() => void onAct({ type: "rematch" })}>
              {t.multi.rematch}
            </Button>
            <Button variant="secondary" className="w-full" onClick={() => void onAct({ type: "to_lobby" })}>
              {t.multi.changeGame}
            </Button>
          </>
        ) : (
          <p className="text-center text-sm font-semibold text-muted">{t.multi.waitRematch(hostName)}</p>
        )}
        <Button variant="ghost" size="md" onClick={onLeave}>
          {t.multi.leave}
        </Button>
      </div>
    </section>
  );
}
