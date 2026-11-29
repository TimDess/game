"use client";

import { motion } from "motion/react";
import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DifficultySlider } from "@/components/ui/DifficultySlider";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/ui/Pill";
import { TimerRing } from "@/components/ui/TimerRing";
import { Token } from "@/components/ui/Token";
import { CATEGORIES, type CategoryId } from "@/content/categories";
import { rankPlayers } from "@/engine/scoring/ranking";
import { useNow } from "@/features/local-party/useNow";
import { t } from "@/i18n";
import { formatRoomCode } from "@/multiplayer/code";
import { QUESTION_COUNTS, ROOM_LIMITS, ROOM_TIMERS, type RoomAction, type RoomPublicView } from "@/multiplayer/room";
import type { Snapshot } from "@/multiplayer/service";
import { errorMessage } from "./api";
import { useRoom, type ConnectionStatus } from "./useRoom";

const OPTION_TOKENS = ["bg-apricot", "bg-sky", "bg-rose", "bg-butter"] as const;

interface Props {
  code: string;
  initial: Snapshot;
  onLeave: () => void;
}

/** Écran d'un salon : salon d'attente, questions, révélations et résultats, tous pilotés par le serveur. */
export function Room({ code, initial, onLeave }: Props) {
  const { snapshot, status, online, offset, act } = useRoom(code, initial);
  const [error, setError] = useState<string | null>(null);
  if (!snapshot) return null;
  const { view, me } = snapshot;
  const myId = me.me;
  const isHost = view.hostId === myId;
  const host = view.players.find((p) => p.id === view.hostId);

  const run = async (action: RoomAction) => {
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
      {view.status === "lobby" && <Lobby view={view} myId={myId} isHost={isHost} hostName={host?.name ?? ""} online={online} onAct={run} onLeave={leave} />}
      {view.status === "playing" && view.game && (
        <Game key={view.game.index} view={view} myChoice={me.game?.myChoice ?? null} myId={myId} isHost={isHost} hostName={host?.name ?? ""} offset={offset} onAct={run} />
      )}
      {view.status === "finished" && <Results view={view} isHost={isHost} hostName={host?.name ?? ""} onAct={run} onLeave={leave} />}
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

/* ─── Salon d'attente ─────────────────────────────────────────────────── */
function Lobby({
  view,
  myId,
  isHost,
  hostName,
  online,
  onAct,
  onLeave,
}: {
  view: RoomPublicView;
  myId: string;
  isHost: boolean;
  hostName: string;
  online: Set<string> | null;
  onAct: (a: RoomAction) => Promise<unknown>;
  onLeave: () => void;
}) {
  const [qr, setQr] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const players = view.players.filter((p) => !p.left);
  const link = typeof window === "undefined" ? "" : `${window.location.origin}/salon?code=${view.code}`;

  useEffect(() => {
    if (!link) return;
    void QRCode.toString(link, { type: "svg", margin: 1, errorCorrectionLevel: "M" }).then(setQr);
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

  return (
    <section className="flex flex-col gap-4" aria-labelledby="lobby-title">
      <h1 id="lobby-title" className="font-display text-[30px] leading-tight font-extrabold tracking-[-0.03em]">
        {t.multi.lobbyTitle}
      </h1>
      <div className="flex items-center gap-4 rounded-[28px] bg-surface p-4 shadow-soft">
        <div
          role="img"
          aria-label={t.multi.qrLabel(formatRoomCode(view.code))}
          className="size-32 shrink-0 overflow-hidden rounded-[18px] bg-white p-1.5 [&_svg]:size-full"
          dangerouslySetInnerHTML={{ __html: qr }}
        />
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
                  <button
                    type="button"
                    onClick={() => void onAct({ type: "transfer_host", to: p.id })}
                    aria-label={t.multi.makeHost(p.name)}
                    className="press inline-flex size-11 items-center justify-center rounded-full text-muted"
                  >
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
          <p className="text-xs font-bold text-muted">{t.multi.questions}</p>
          <Segmented
            label={t.multi.questions}
            value={String(view.settings.questions)}
            options={QUESTION_COUNTS.map((n) => ({ value: String(n), label: String(n) }))}
            onChange={(v) => void onAct({ type: "update_settings", settings: { questions: Number(v) as 5 | 10 | 15 } })}
          />
          <p className="text-xs font-bold text-muted">{t.multi.timer}</p>
          <Segmented
            label={t.multi.timer}
            value={view.settings.timerSeconds === null ? "off" : String(view.settings.timerSeconds)}
            options={[...ROOM_TIMERS.map((s) => ({ value: String(s), label: t.multi.seconds(s) })), { value: "off", label: t.multi.timerOff }]}
            onChange={(v) => void onAct({ type: "update_settings", settings: { timerSeconds: v === "off" ? null : (Number(v) as 15 | 20 | 30) } })}
          />
          <DifficultySlider value={view.settings.difficulty} onChange={(difficulty) => void onAct({ type: "update_settings", settings: { difficulty } })} compact />
        </section>
      ) : (
        <p className="rounded-[18px] bg-table px-4 py-3 text-[15px] font-semibold">{t.multi.waitingHost(hostName)}</p>
      )}

      <div className="mt-auto flex flex-col gap-2 pt-2">
        {isHost && (
          <>
            {players.length < ROOM_LIMITS.minPlayers && <p className="text-center text-sm font-semibold text-muted">{t.multi.needPlayers}</p>}
            <Button className="w-full" disabled={players.length < ROOM_LIMITS.minPlayers} onClick={() => void onAct({ type: "start" })}>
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

/* ─── Question et révélation ──────────────────────────────────────────── */
function Game({
  view,
  myChoice,
  myId,
  isHost,
  hostName,
  offset,
  onAct,
}: {
  view: RoomPublicView;
  myChoice: number | null;
  myId: string;
  isHost: boolean;
  hostName: string;
  offset: number;
  onAct: (a: RoomAction) => Promise<{ ok: boolean }>;
}) {
  const game = view.game!;
  const players = view.players.filter((p) => !p.left);
  const asking = game.phase === "question";
  const now = useNow(asking && game.deadline !== null);
  const remaining = game.deadline !== null && now > 0 ? Math.max(0, game.deadline - (now + offset)) : null;
  const closeSent = useRef(false);
  const [pending, setPending] = useState<number | null>(null);
  const chosen = myChoice ?? pending;

  // Fin du chrono : n'importe quel téléphone demande la clôture, le serveur vérifie l'heure (une seule fois).
  useEffect(() => {
    if (asking && remaining === 0 && !closeSent.current) {
      closeSent.current = true;
      void onAct({ type: "close" });
    }
  }, [asking, remaining, onAct]);

  async function answer(choice: number) {
    if (chosen !== null) return;
    setPending(choice);
    const r = await onAct({ type: "answer", choice });
    if (!r.ok) setPending(null);
  }

  const category = CATEGORIES[game.question.category as CategoryId]?.label ?? CATEGORIES.culture.label;
  const reveal = game.reveal;
  const myResult = reveal ? (reveal.choices[myId] === undefined ? null : reveal.choices[myId] === reveal.correctIndex) : null;
  const last = game.index + 1 >= game.total;

  return (
    <section className="flex flex-1 flex-col" aria-labelledby="multi-question">
      <div className="flex items-center justify-between gap-3">
        <div className="leading-tight">
          <p className="text-xs font-bold text-muted">{t.multi.questionOf(game.index + 1, game.total)}</p>
          <p className="text-sm font-bold">{t.multi.answered(game.answeredIds.filter((id) => game.activeIds.includes(id)).length, game.activeIds.length)}</p>
        </div>
        {asking && remaining !== null && game.timerSeconds !== null && <TimerRing remainingMs={remaining} totalMs={game.timerSeconds * 1000} size={64} />}
      </div>

      <div className="anim-fade-up mt-3 rounded-[28px] bg-surface p-5 shadow-soft">
        <span className="inline-flex items-center gap-2 rounded-full bg-table px-3 py-1.5 text-xs font-bold">
          <span className="size-2 rounded-full bg-violet" />
          {category}
        </span>
        <h1 id="multi-question" className="mt-3 font-display text-[26px] leading-[1.14] font-extrabold tracking-[-0.025em]">
          {game.question.prompt}
        </h1>
      </div>

      <div className="mt-4 flex flex-col gap-2.5" role="group" aria-label={t.quiz.answers}>
        {game.question.options.map((option, i) => {
          const isCorrect = reveal?.correctIndex === i;
          const isMine = chosen === i;
          let tone = isMine ? "bg-violet text-on-violet" : "bg-surface text-ink";
          if (reveal) tone = isCorrect ? "bg-sage text-piece-ink" : isMine ? "bg-rose text-piece-ink" : "bg-surface text-ink opacity-45";
          return (
            <button
              key={option}
              type="button"
              disabled={!asking || chosen !== null}
              onClick={() => void answer(i)}
              aria-pressed={isMine}
              className={`press flex min-h-[60px] w-full items-center gap-3 rounded-full py-2.5 pr-5 pl-2.5 text-left text-[17px] font-bold shadow-soft transition-[opacity,background-color] duration-300 disabled:cursor-default ${tone}`}
            >
              <span aria-hidden className={`${OPTION_TOKENS[i]} inline-flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-piece-ink`}>
                {"ABCD"[i]}
              </span>
              <span className="flex-1">{option}</span>
              {reveal && isCorrect && <Icon name="check" size={22} strokeWidth={3} />}
            </button>
          );
        })}
      </div>

      {asking ? (
        <div className="mt-4 text-center" aria-live="polite">
          {chosen !== null && (
            <p className="font-bold">
              <Icon name="check" size={16} strokeWidth={3} className="mr-1 inline text-violet" />
              {t.multi.sent} · <span className="text-muted">{t.multi.waitOthers}</span>
            </p>
          )}
          <ul className="mt-3 flex flex-wrap justify-center gap-1.5" aria-label={t.multi.players(players.length)}>
            {players.map((p) => (
              <li key={p.id} className={`transition-opacity ${game.answeredIds.includes(p.id) ? "opacity-100" : "opacity-30"}`} title={p.name}>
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
        reveal && (
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="mt-4" aria-live="polite">
            <p className="text-lg font-extrabold">{t.multi.yourResult(myResult)}</p>
            {reveal.explanation && <p className="mt-1 text-[15px] text-muted">{reveal.explanation}</p>}
            {reveal.sourceUrl && (
              <a href={reveal.sourceUrl} target="_blank" rel="noreferrer noopener" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted underline underline-offset-4">
                {t.common.sourcePrefix(reveal.sourceLabel)} <Icon name="external" size={14} />
              </a>
            )}
            <h2 className="mt-3 text-sm font-bold">{t.multi.choices}</h2>
            <ul className="mt-1.5 flex flex-col gap-1.5">
              {rankPlayers(players, game.scores).map((r) => {
                const c = reveal.choices[r.player.id];
                return (
                  <li key={r.player.id} className="flex items-center gap-2.5 rounded-[18px] bg-surface p-2 pr-3 shadow-soft">
                    <Token avatar={r.player.avatar} size={28} />
                    <span className="min-w-0 flex-1 truncate font-bold">{r.player.name}</span>
                    <span className={`text-sm font-extrabold ${c === reveal.correctIndex ? "text-violet" : "text-muted"}`}>{c === undefined ? t.multi.noAnswer : "ABCD"[c]}</span>
                    <span className="w-12 text-right font-display font-extrabold tabular-nums">{r.score}</span>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )
      )}

      <div className="mt-auto pt-5">
        {!asking &&
          (isHost ? (
            <Button className="w-full" onClick={() => void onAct({ type: "next" })} autoFocus>
              {last ? t.multi.finish : t.multi.next} <Icon name="arrowRight" />
            </Button>
          ) : (
            <p className="text-center text-sm font-semibold text-muted">{t.multi.waitHostNext(hostName)}</p>
          ))}
      </div>
    </section>
  );
}

/* ─── Résultats ───────────────────────────────────────────────────────── */
function Results({
  view,
  isHost,
  hostName,
  onAct,
  onLeave,
}: {
  view: RoomPublicView;
  isHost: boolean;
  hostName: string;
  onAct: (a: RoomAction) => Promise<unknown>;
  onLeave: () => void;
}) {
  const game = view.game!;
  const ranking = rankPlayers(view.players, game.scores);
  const top = ranking.filter((r) => r.rank === 1);
  return (
    <section className="flex flex-1 flex-col" aria-labelledby="multi-results">
      <p className="text-sm font-bold text-muted">{t.multi.resultsSub(game.total)}</p>
      <h1 id="multi-results" className="anim-fade-up mt-1 font-display text-[32px] leading-[1.06] font-extrabold tracking-[-0.035em]">
        {t.multi.resultsTitle(top.length === 1 ? top[0].player.name : null)}
      </h1>
      <ol className="mt-5 flex flex-col gap-2" aria-label={t.multi.ranking}>
        {ranking.map((r, i) => (
          <motion.li
            key={r.player.id}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 + i * 0.1 }}
            className={`flex items-center gap-3 rounded-[20px] p-2.5 pr-3 shadow-soft ${r.rank === 1 ? "bg-butter text-piece-ink" : "bg-surface"}`}
          >
            <span className="w-5 text-center text-sm font-extrabold">{r.rank}</span>
            <Token avatar={r.player.avatar} size={34} />
            <span className="min-w-0 flex-1 truncate font-bold">{r.player.name}</span>
            <span className="font-display text-lg font-extrabold tabular-nums">{r.score}</span>
          </motion.li>
        ))}
      </ol>
      <div className="mt-auto flex flex-col gap-2 pt-6">
        {isHost ? (
          <Button className="w-full" onClick={() => void onAct({ type: "rematch" })}>
            {t.multi.rematch}
          </Button>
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
