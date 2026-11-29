"use client";

import { motion } from "motion/react";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Token } from "@/components/ui/Token";
import { CATEGORIES, type CategoryId } from "@/content/categories";
import type { Avatar } from "@/engine/core/types";
import { pollOutcome } from "@/engine/mechanics/poll/reducer";
import { formatNumber, parseNumber } from "@/features/local-party/EstimateRound";
import { t } from "@/i18n";
import { useSound, youtubeSearchUrl } from "@/media";

/*
 * Contenu d'une manche multijoueur, jeu par jeu : la question (ce que chacun peut faire)
 * et la révélation (réponse, choix de chacun). Les éléments reçus sont des projections du serveur.
 */

interface AnswerProps {
  item: unknown;
  mine: unknown;
  disabled: boolean;
  onSubmit: (value: unknown) => void;
}
interface RevealProps {
  item: unknown;
  reveal: { item: unknown; submissions: Record<string, unknown>; points: Record<string, number> };
  players: { id: string; name: string; avatar: Avatar }[];
  myId: string;
  mine?: unknown;
}

const OPTION_TOKENS = ["bg-apricot", "bg-sky", "bg-rose", "bg-butter"] as const;

function Card({ children, badge }: { children: React.ReactNode; badge?: string }) {
  return (
    <div className="anim-fade-up rounded-[28px] bg-surface p-5 shadow-soft">
      {badge && (
        <span className="mb-3 inline-flex items-center gap-2 rounded-full bg-table px-3 py-1.5 text-xs font-bold">
          <span className="size-2 rounded-full bg-violet" />
          {badge}
        </span>
      )}
      {children}
    </div>
  );
}
const Title = ({ children }: { children: React.ReactNode }) => <h2 className="font-display text-[25px] leading-[1.15] font-extrabold tracking-[-0.025em]">{children}</h2>;

function Source({ url, label }: { url?: string; label?: string }) {
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noreferrer noopener" className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted underline underline-offset-4">
      {t.common.sourcePrefix(label)} <Icon name="external" size={14} />
    </a>
  );
}

/** Qui a répondu quoi : pions groupés par réponse. */
function Who({ players, ids }: { players: RevealProps["players"]; ids: string[] }) {
  if (ids.length === 0) return null;
  return (
    <span className="flex -space-x-1.5">
      {ids.map((id) => {
        const p = players.find((x) => x.id === id);
        return p ? <Token key={id} avatar={p.avatar} size={22} /> : null;
      })}
    </span>
  );
}

function OptionButton({ index, label, state, disabled, onClick, children }: { index: number; label: string; state: "idle" | "mine" | "correct" | "wrong" | "dim"; disabled: boolean; onClick?: () => void; children?: React.ReactNode }) {
  const tone = { idle: "bg-surface text-ink", mine: "bg-violet text-on-violet", correct: "bg-sage text-piece-ink", wrong: "bg-rose text-piece-ink", dim: "bg-surface text-ink opacity-45" }[state];
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-pressed={state === "mine"}
      className={`press flex min-h-[60px] w-full items-center gap-3 rounded-full py-2.5 pr-4 pl-2.5 text-left text-[17px] font-bold shadow-soft transition-[opacity,background-color] duration-300 disabled:cursor-default ${tone}`}
    >
      <span aria-hidden className={`${OPTION_TOKENS[index % 4]} inline-flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-extrabold text-piece-ink`}>
        {"ABCD"[index]}
      </span>
      <span className="flex-1">{label}</span>
      {children}
    </button>
  );
}

/* ─── Quiz ─────────────────────────────────────────────────────────── */
interface QuizItem {
  prompt: string;
  options: string[];
  category: string;
}
interface QuizRevealItem {
  correctIndex: number;
  explanation?: string;
  sourceUrl?: string;
  sourceLabel?: string;
}
const categoryLabel = (c: string) => CATEGORIES[c as CategoryId]?.label ?? CATEGORIES.culture.label;

export function QuizAnswer({ item, mine, disabled, onSubmit }: AnswerProps) {
  const q = item as QuizItem;
  return (
    <>
      <Card badge={categoryLabel(q.category)}>
        <Title>{q.prompt}</Title>
      </Card>
      <div className="mt-4 flex flex-col gap-2.5" role="group" aria-label={t.quiz.answers}>
        {q.options.map((o, i) => (
          <OptionButton key={o} index={i} label={o} state={mine === i ? "mine" : "idle"} disabled={disabled} onClick={() => onSubmit(i)} />
        ))}
      </div>
    </>
  );
}

export function QuizReveal({ item, reveal, players, myId }: RevealProps) {
  const q = item as QuizItem;
  const r = reveal.item as QuizRevealItem;
  const mine = reveal.submissions[myId];
  return (
    <>
      <Card badge={categoryLabel(q.category)}>
        <Title>{q.prompt}</Title>
      </Card>
      <div className="mt-4 flex flex-col gap-2.5" role="group" aria-label={t.quiz.answers}>
        {q.options.map((o, i) => {
          const ids = Object.entries(reveal.submissions).filter(([, v]) => v === i).map(([id]) => id);
          return (
            <OptionButton key={o} index={i} label={o} state={i === r.correctIndex ? "correct" : mine === i ? "wrong" : "dim"} disabled>
              <Who players={players} ids={ids} />
              {i === r.correctIndex && <Icon name="check" size={22} strokeWidth={3} />}
            </OptionButton>
          );
        })}
      </div>
      <p className="mt-4 text-lg font-extrabold">{t.multi.yourResult(mine === undefined ? null : mine === r.correctIndex)}</p>
      {r.explanation && <p className="mt-1 text-[15px] text-muted">{r.explanation}</p>}
      <Source url={r.sourceUrl} label={r.sourceLabel} />
    </>
  );
}

/* ─── Info ou intox ────────────────────────────────────────────────── */
export function InfoAnswer({ item, mine, disabled, onSubmit }: AnswerProps) {
  const s = item as { statement: string };
  return (
    <>
      <Card>
        <Title>{s.statement}</Title>
      </Card>
      <div className="mt-4 grid grid-cols-2 gap-3" role="group" aria-label={t.quiz.answers}>
        {[true, false].map((v) => (
          <button
            key={String(v)}
            type="button"
            disabled={disabled}
            onClick={() => onSubmit(v)}
            aria-pressed={mine === v}
            className={`press min-h-24 rounded-[24px] font-display text-2xl font-black shadow-piece disabled:cursor-default ${mine === v ? "bg-violet text-on-violet" : v ? "bg-sage text-piece-ink" : "bg-rose text-piece-ink"} ${disabled && mine !== v ? "opacity-50" : ""}`}
          >
            {v ? t.multi.info : t.multi.intox}
          </button>
        ))}
      </div>
    </>
  );
}

export function InfoReveal({ item, reveal, players, myId }: RevealProps) {
  const s = item as { statement: string };
  const r = reveal.item as { isTrue: boolean; explanation: string; sourceUrl?: string; sourceLabel?: string };
  const mine = reveal.submissions[myId];
  return (
    <>
      <p className="text-[15px] leading-snug text-muted">« {s.statement} »</p>
      <motion.div initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} className={`mt-3 rounded-[28px] p-5 text-piece-ink shadow-piece ${r.isTrue ? "bg-sage" : "bg-rose"}`}>
        <Title>{r.isTrue ? t.multi.wasInfo : t.multi.wasIntox}</Title>
        <p className="mt-2 text-[15px]">{r.explanation.replace(/^(Info|Intox) ! /, "")}</p>
      </motion.div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm font-bold">
        {[true, false].map((v) => (
          <div key={String(v)} className="flex items-center justify-between rounded-[18px] bg-surface p-3 shadow-soft">
            <span>{v ? t.multi.info : t.multi.intox}</span>
            <Who players={players} ids={Object.entries(reveal.submissions).filter(([, x]) => x === v).map(([id]) => id)} />
          </div>
        ))}
      </div>
      <p className="mt-3 text-lg font-extrabold">{t.multi.yourResult(mine === undefined ? null : mine === r.isTrue)}</p>
      <Source url={r.sourceUrl} label={r.sourceLabel} />
    </>
  );
}

/* ─── Juste chiffre ────────────────────────────────────────────────── */
interface EstimateItem {
  prompt: string;
  unit: string;
  min: number;
  max: number;
  decimals: number;
  referenceDate?: string;
}

export function EstimateAnswer({ item, mine, disabled, onSubmit }: AnswerProps) {
  const q = item as EstimateItem;
  const inputId = useId();
  const [raw, setRaw] = useState(typeof mine === "number" ? String(mine) : "");
  const [error, setError] = useState<string | null>(null);
  const parsed = parseNumber(raw);
  const sliderValue = parsed !== null && parsed >= q.min && parsed <= q.max ? parsed : (q.min + q.max) / 2;
  const step = q.decimals > 0 ? 10 ** -q.decimals : Math.max(1, Math.round((q.max - q.min) / 1000));
  const fmt = (v: number) => formatNumber(v, q.decimals, q.unit);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (parsed === null) return setError(t.multi.notANumber);
    if (parsed < q.min || parsed > q.max) return setError(t.multi.between(fmt(q.min), fmt(q.max)));
    onSubmit(parsed);
  }
  return (
    <form onSubmit={submit} noValidate>
      <Card badge={getEstimateBadge()}>
        <Title>{q.prompt}</Title>
        {q.referenceDate && <p className="mt-2 text-sm text-muted">{t.estimate.reference(q.referenceDate)}</p>}
      </Card>
      <label htmlFor={inputId} className="mt-4 block px-1 text-sm font-bold">
        {t.multi.yourEstimate}
      </label>
      <div className="mt-1.5 flex items-center gap-3 rounded-[22px] border-2 border-edge bg-surface px-4 focus-within:border-violet">
        <input
          id={inputId}
          value={raw}
          disabled={disabled}
          onChange={(e) => {
            setRaw(e.target.value);
            setError(null);
          }}
          inputMode={q.decimals > 0 ? "decimal" : "numeric"}
          autoComplete="off"
          className="min-h-16 min-w-0 flex-1 bg-transparent font-display text-4xl font-extrabold text-ink tabular-nums focus:outline-none disabled:opacity-60"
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
        disabled={disabled}
        onChange={(e) => {
          setRaw(String(Number(e.target.value)));
          setError(null);
        }}
        aria-label={t.estimate.slider}
        className="mt-3 h-11 w-full cursor-pointer accent-(--violet)"
      />
      <p role="status" className="min-h-5 px-1 text-sm font-semibold">
        {error}
      </p>
      {!disabled && (
        <Button type="submit" className="mt-2 w-full">
          {t.multi.sendEstimate}
        </Button>
      )}
    </form>
  );
}
const getEstimateBadge = () => t.estimate.badge;

export function EstimateReveal({ item, reveal, players }: RevealProps) {
  const q = item as EstimateItem;
  const r = reveal.item as { answer: number; explanation?: string; sourceUrl?: string; sourceLabel?: string };
  const fmt = (v: number) => formatNumber(v, q.decimals, q.unit);
  const rows = Object.entries(reveal.submissions)
    .map(([id, v]) => ({ id, v: v as number, d: Math.abs((v as number) - r.answer) }))
    .sort((a, b) => a.d - b.d);
  return (
    <>
      <p className="text-[15px] leading-snug text-muted">{q.prompt}</p>
      <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="mt-3 rounded-[28px] bg-butter p-5 text-piece-ink shadow-piece">
        <Title>{t.multi.estimateRight(fmt(r.answer), q.unit)}</Title>
        {r.explanation && <p className="mt-2 text-[15px]">{r.explanation}</p>}
      </motion.div>
      <ol className="mt-3 flex flex-col gap-1.5">
        {rows.map((row) => {
          const p = players.find((x) => x.id === row.id);
          if (!p) return null;
          return (
            <li key={row.id} className="flex items-center gap-2.5 rounded-[18px] bg-surface p-2 pr-3 shadow-soft">
              <Token avatar={p.avatar} size={26} />
              <span className="min-w-0 flex-1 truncate font-bold">{p.name}</span>
              <span className="font-display font-extrabold tabular-nums">{fmt(row.v)}</span>
            </li>
          );
        })}
      </ol>
      <Source url={r.sourceUrl} label={r.sourceLabel} />
    </>
  );
}

/* ─── La majorité ──────────────────────────────────────────────────── */
export function PollAnswer({ item, mine, disabled, onSubmit }: AnswerProps) {
  const q = item as { prompt: string; options: string[] };
  return (
    <>
      <Card>
        <Title>{q.prompt}</Title>
        <p className="mt-2 text-sm text-muted">{t.multi.majorityHint}</p>
      </Card>
      <div className="mt-4 flex flex-col gap-2.5" role="group" aria-label={t.quiz.answers}>
        {q.options.map((o, i) => (
          <OptionButton key={o} index={i} label={o} state={mine === i ? "mine" : "idle"} disabled={disabled} onClick={() => onSubmit(i)} />
        ))}
      </div>
    </>
  );
}

export function PollReveal({ item, reveal, players }: RevealProps) {
  const q = item as { prompt: string; options: string[] };
  const subs = reveal.submissions as Record<string, number>;
  const { counts, majority } = pollOutcome(subs, q.options.length);
  const total = Math.max(1, Object.keys(subs).length);
  return (
    <>
      <p className="text-[15px] leading-snug text-muted">« {q.prompt} »</p>
      <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className={`mt-3 rounded-[28px] p-5 text-piece-ink shadow-piece ${majority === null ? "bg-butter" : "bg-mint"}`}>
        <Title>{t.multi.majorityResult(majority === null ? null : q.options[majority])}</Title>
      </motion.div>
      <ul className="mt-3 flex flex-col gap-2">
        {q.options.map((o, i) => (
          <li key={o} className={`rounded-[18px] bg-surface p-3 shadow-soft ${majority === i ? "ring-2 ring-violet" : ""}`}>
            <div className="flex items-center gap-2">
              <span className="min-w-0 flex-1 font-bold">{o}</span>
              <Who players={players} ids={Object.entries(subs).filter(([, v]) => v === i).map(([id]) => id)} />
              <span className="w-8 text-right font-display font-extrabold tabular-nums">{counts[i]}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-table" aria-hidden>
              <motion.div initial={{ width: 0 }} animate={{ width: `${Math.round((counts[i] / total) * 100)}%` }} className={`h-full rounded-full ${OPTION_TOKENS[i % 4]}`} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ─── Chronologie ──────────────────────────────────────────────────── */
export function ChronoAnswer({ item, mine, disabled, onSubmit }: AnswerProps) {
  const c = item as { prompt: string; cards: { index: number; label: string }[] };
  const [picks, setPicks] = useState<number[]>(Array.isArray(mine) ? (mine as number[]) : []);
  const n = c.cards.length;
  const toggle = (index: number) =>
    setPicks((prev) => {
      if (prev.includes(index)) return prev.filter((i) => i !== index);
      const next = [...prev, index];
      if (next.length === n - 1) {
        const last = c.cards.find((card) => !next.includes(card.index));
        if (last) next.push(last.index);
      }
      return next;
    });
  return (
    <>
      <Card>
        <Title>{c.prompt}</Title>
        <p className="mt-2 text-sm text-muted">{t.multi.orderHint}</p>
      </Card>
      <ul className="mt-4 flex flex-col gap-2.5" aria-label={t.chrono.events}>
        {c.cards.map((card) => {
          const rank = picks.indexOf(card.index);
          const placed = rank >= 0;
          return (
            <li key={card.index}>
              <button
                type="button"
                disabled={disabled}
                aria-pressed={placed}
                onClick={() => toggle(card.index)}
                className={`press flex min-h-[56px] w-full items-center gap-3 rounded-[22px] py-2 pr-4 pl-2.5 text-left text-[16px] font-bold shadow-soft ${placed ? "bg-violet text-on-violet" : "bg-surface text-ink"}`}
              >
                <span aria-hidden className={`inline-flex size-9 shrink-0 items-center justify-center rounded-[18%] font-display font-extrabold ${placed ? "bg-on-violet text-violet" : "border-2 border-dashed border-edge"}`}>
                  {placed ? rank + 1 : ""}
                </span>
                <span className="min-w-0 flex-1 leading-snug">{card.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {!disabled && (
        <Button className="mt-4 w-full" disabled={picks.length !== n} onClick={() => onSubmit(picks)}>
          {picks.length === n ? t.multi.sendOrder : t.multi.orderRemaining(n - picks.length)}
        </Button>
      )}
    </>
  );
}

export function ChronoReveal({ item, reveal, myId }: RevealProps) {
  const c = item as { prompt: string };
  const r = reveal.item as { events: { label: string; year: number }[]; explanation?: string; sourceUrl?: string; sourceLabel?: string };
  const mine = reveal.submissions[myId] as number[] | undefined;
  return (
    <>
      <p className="text-[15px] leading-snug text-muted">{c.prompt}</p>
      <h2 className="mt-3 text-sm font-bold">{t.multi.rightOrder}</h2>
      <ol className="mt-1.5 flex flex-col gap-1.5" aria-label={t.multi.rightOrder}>
        {r.events.map((e, i) => {
          const ok = mine?.[i] === i;
          return (
            <li key={i} className="flex items-center gap-3 rounded-[18px] bg-surface p-2.5 pr-3 shadow-soft">
              <span className="w-14 shrink-0 text-center leading-none">
                <span className="block font-display text-lg font-black tabular-nums">{Math.abs(e.year)}</span>
                {e.year < 0 && <span className="block text-[11px] font-bold text-muted">{t.chrono.bc}</span>}
              </span>
              <span className="min-w-0 flex-1 leading-snug font-bold">{e.label}</span>
              {mine && <span className={`rounded-full px-2 py-0.5 text-xs font-extrabold text-piece-ink ${ok ? "bg-sage" : "bg-rose"}`}>{ok ? t.chrono.wellPlaced : t.chrono.placedAt(mine.indexOf(i) + 1)}</span>}
            </li>
          );
        })}
      </ol>
      {r.explanation && <p className="mt-2 text-sm text-muted">{r.explanation}</p>}
      <Source url={r.sourceUrl} label={r.sourceLabel} />
    </>
  );
}

/* ─── Reconnais le son ─────────────────────────────────────────────── */
function SoundButton({ file }: { file: string }) {
  const { play, playing, failed } = useSound(file);
  return (
    <>
      <button type="button" onClick={play} className={`press flex min-h-28 w-full flex-col items-center justify-center gap-1 rounded-[28px] text-piece-ink shadow-piece ${playing ? "bg-butter" : "bg-sky"}`}>
        <Icon name="play" size={34} strokeWidth={2.4} />
        <span className="font-display text-xl font-black">{playing ? t.sound.playing : t.sound.listen}</span>
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-sm font-semibold">
          {t.sound.failed}
        </p>
      )}
    </>
  );
}

export function SoundAnswer({ item, mine, disabled, onSubmit }: AnswerProps) {
  const s = item as { file: string; options: string[] };
  return (
    <>
      <SoundButton file={s.file} />
      <div className="mt-4 flex flex-col gap-2.5" role="group" aria-label={t.quiz.answers}>
        {s.options.map((o, i) => (
          <OptionButton key={o} index={i} label={o} state={mine === i ? "mine" : "idle"} disabled={disabled} onClick={() => onSubmit(i)} />
        ))}
      </div>
    </>
  );
}

export function SoundReveal({ item, reveal, players, myId }: RevealProps) {
  const s = item as { file: string; options: string[] };
  const r = reveal.item as { answerIndex: number; credit: { author: string; license: string; sourceUrl: string } };
  const mine = reveal.submissions[myId];
  return (
    <>
      <SoundButton file={s.file} />
      <div className="mt-4 flex flex-col gap-2.5" role="group" aria-label={t.quiz.answers}>
        {s.options.map((o, i) => (
          <OptionButton key={o} index={i} label={o} state={i === r.answerIndex ? "correct" : mine === i ? "wrong" : "dim"} disabled>
            <Who players={players} ids={Object.entries(reveal.submissions).filter(([, v]) => v === i).map(([id]) => id)} />
          </OptionButton>
        ))}
      </div>
      <p className="mt-4 text-lg font-extrabold">{t.multi.yourResult(mine === undefined ? null : mine === r.answerIndex)}</p>
      <a href={r.credit.sourceUrl} target="_blank" rel="noreferrer noopener" className="mt-1 text-sm text-muted underline underline-offset-4">
        {t.sound.credit(r.credit.author, r.credit.license)}
      </a>
    </>
  );
}

/* ─── Blind test « DJ » ────────────────────────────────────────────── */
export function BlindAnswer({ item, mine, disabled, onSubmit }: AnswerProps) {
  const s = item as { options: string[] };
  return (
    <>
      <Card>
        <Title>{t.multi.blindQuestion}</Title>
        <p className="mt-2 text-sm text-muted">{t.multi.blindHint}</p>
      </Card>
      <div className="mt-4 flex flex-col gap-2.5" role="group" aria-label={t.quiz.answers}>
        {s.options.map((o, i) => (
          <OptionButton key={o} index={i} label={o} state={mine === i ? "mine" : "idle"} disabled={disabled} onClick={() => onSubmit(i)} />
        ))}
      </div>
    </>
  );
}

export function BlindReveal({ item, reveal, players, myId }: RevealProps) {
  const s = item as { options: string[] };
  const r = reveal.item as { answerIndex: number; title: string; artist: string; year: number };
  const mine = reveal.submissions[myId];
  return (
    <>
      <motion.div initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} className="rounded-[28px] bg-rose p-5 text-piece-ink shadow-piece">
        <p className="text-sm font-bold">{t.blindTest.itWas}</p>
        <Title>{r.title}</Title>
        <p className="mt-1 font-semibold">{t.blindTest.byYear(r.artist, r.year)}</p>
        <a href={youtubeSearchUrl(r.title, r.artist)} target="_blank" rel="noreferrer noopener" className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-sm font-bold text-ink">
          {t.blindTest.clip} <Icon name="external" size={14} />
        </a>
      </motion.div>
      <div className="mt-4 flex flex-col gap-2" role="group" aria-label={t.quiz.answers}>
        {s.options.map((o, i) => (
          <OptionButton key={o} index={i} label={o} state={i === r.answerIndex ? "correct" : mine === i ? "wrong" : "dim"} disabled>
            <Who players={players} ids={Object.entries(reveal.submissions).filter(([, v]) => v === i).map(([id]) => id)} />
          </OptionButton>
        ))}
      </div>
      {mine !== undefined && <p className="mt-4 text-lg font-extrabold">{t.multi.yourResult(mine === r.answerIndex)}</p>}
    </>
  );
}

/** Ce que voit l'organisateur-DJ pendant la question : le morceau à lancer depuis son appli. */
export function DjPanel({ dj }: { dj: unknown }) {
  const s = dj as { title: string; artist: string; year: number } | null;
  if (!s) return null;
  return (
    <>
      <div className="rounded-[20px] bg-ink px-4 py-3 text-bg">
        <p className="text-xs font-bold opacity-80">{t.blindTest.hideScreen}</p>
      </div>
      <div className="anim-fade-up mt-3 rounded-[28px] bg-surface p-5 shadow-soft">
        <p className="text-sm font-bold text-violet">{t.blindTest.playNow}</p>
        <Title>{s.title}</Title>
        <p className="mt-1 text-lg font-semibold">{t.blindTest.byYear(s.artist, s.year)}</p>
      </div>
      <p className="mt-3 px-1 text-xs text-muted">{t.blindTest.noMusicStored}</p>
    </>
  );
}
