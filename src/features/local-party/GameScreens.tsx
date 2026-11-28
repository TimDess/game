"use client";

import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { TimerRing } from "@/components/ui/TimerRing";
import { Token } from "@/components/ui/Token";
import { CATEGORIES, type CategoryId } from "@/content/categories";
import type { Player } from "@/engine/core/types";
import type { AnswerState } from "@/engine/mechanics/answer/reducer";
import { getGame } from "@/games/registry";
import { verdictFor } from "./messages";

/* ─── Introduction de manche ─────────────────────────────────────────── */
export function RoundIntro({ state, onStart }: { state: AnswerState; onStart: () => void }) {
  const quiz = getGame("quiz");
  return (
    <section className="flex flex-1 flex-col items-center justify-center text-center" aria-labelledby="intro-title">
      <div className="anim-fade-up flex w-full max-w-sm flex-col items-center rounded-[32px] bg-surface px-6 py-10 shadow-soft">
        <Token avatar={{ shape: quiz.meta.shape, color: "lilac" }} size={84} drop />
        <p className="mt-6 text-sm font-bold text-muted">Manche 1 · {state.turns.length} questions</p>
        <h1 id="intro-title" className="mt-1 font-display text-5xl font-black tracking-[-0.04em]">
          {quiz.meta.name}
        </h1>
        <p className="mt-4 text-lg leading-snug font-semibold">{quiz.meta.oneLineRule}</p>
        <p className="mt-3 text-sm text-muted">
          {state.settings.timerSeconds === null
            ? "Pas de chrono : prenez le temps qu'il faut."
            : `${state.settings.timerSeconds} secondes par question.`}{" "}
          Une bonne réponse rapporte 100 points.
        </p>
      </div>
      <Button className="mt-8 w-full max-w-sm" onClick={onStart} autoFocus>
        C&apos;est parti <Icon name="arrowRight" />
      </Button>
    </section>
  );
}

/* ─── Passage du téléphone ───────────────────────────────────────────── */
export function Handoff({ player, index, total, onReady }: { player: Player; index: number; total: number; onReady: () => void }) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center text-center" aria-live="polite">
      <div className="anim-fade-up flex flex-col items-center">
        <Token avatar={player.avatar} size={112} drop />
        <p className="mt-8 text-base font-bold text-muted">
          Question {index + 1} sur {total}
        </p>
        <p className="mt-1 text-lg font-bold">Passe le téléphone à</p>
        <h1 className="mt-1 font-display text-6xl leading-none font-black tracking-[-0.04em] break-words">{player.name}</h1>
      </div>
      <Button className="mt-10 w-full max-w-sm" onClick={onReady} autoFocus>
        C&apos;est moi, {player.name}
      </Button>
    </section>
  );
}

/* ─── Question et révélation ─────────────────────────────────────────── */
interface QuestionProps {
  state: AnswerState;
  remainingMs: number | null;
  onAnswer: (choice: number) => void;
  onNext: () => void;
  nextPlayer: Player | null;
}

const OPTION_TOKENS = ["bg-apricot", "bg-sky", "bg-rose", "bg-butter"] as const;
const OPTION_RADIUS = ["50%", "28%", "50% 50% 28% 28%", "18%"] as const;

export function QuestionScreen({ state, remainingMs, onAnswer, onNext, nextPlayer }: QuestionProps) {
  const turn = state.turns[state.turnIndex];
  const result = state.results[state.turnIndex];
  const revealed = state.phase === "reveal" && result !== null;
  const q = turn.question;
  const category = CATEGORIES[q.category as CategoryId]?.label ?? "Culture générale";
  const verdictKind = result?.correct ? "correct" : result?.timedOut ? "timeout" : "wrong";

  return (
    <section className="flex flex-1 flex-col" aria-labelledby="question-title">
      <div className="anim-fade-up rounded-[28px] bg-surface p-5 shadow-soft">
        <span className="inline-flex items-center gap-2 rounded-full bg-table px-3 py-1.5 text-xs font-bold">
          <span className="size-2 rounded-full bg-violet" />
          {category}
        </span>
        <h1 id="question-title" className="mt-3 font-display text-[28px] leading-[1.12] font-extrabold tracking-[-0.025em]">
          {q.prompt}
        </h1>
      </div>

      <div className="mt-4 flex flex-col gap-2.5" role="group" aria-label="Réponses">
        {q.options.map((option, i) => {
          const isCorrect = i === q.correctIndex;
          const isChosen = result?.choice === i;
          let tone = "bg-surface text-ink";
          if (revealed) tone = isCorrect ? "bg-sage text-piece-ink" : isChosen ? "bg-rose text-piece-ink" : "bg-surface text-ink opacity-45";
          const status = revealed ? (isCorrect ? ", bonne réponse" : isChosen ? ", ta réponse, fausse" : "") : "";
          return (
            <button
              key={option}
              type="button"
              disabled={revealed}
              onClick={() => onAnswer(i)}
              aria-label={`${"ABCD"[i]} : ${option}${status}`}
              className={`press flex min-h-[60px] w-full items-center gap-3 rounded-full py-2.5 pr-5 pl-2.5 text-left text-[17px] font-bold shadow-soft transition-[opacity,background-color] duration-300 disabled:cursor-default ${tone}`}
            >
              <span
                aria-hidden
                className={`${OPTION_TOKENS[i]} inline-flex size-10 shrink-0 items-center justify-center text-sm font-extrabold text-piece-ink shadow-piece-sm`}
                style={{ borderRadius: OPTION_RADIUS[i] }}
              >
                {"ABCD"[i]}
              </span>
              <span className="flex-1">{option}</span>
              {revealed && isCorrect && <Icon name="check" size={22} strokeWidth={3} />}
              {revealed && isChosen && !isCorrect && <Icon name="close" size={20} strokeWidth={3} />}
            </button>
          );
        })}
      </div>

      {revealed && result && (
        <div className="anim-fade-up mt-4 px-1" aria-live="polite">
          <p className="text-[15px] leading-relaxed text-muted">
            <strong className="text-ink">
              {verdictFor(verdictKind, state.turnIndex)} {result.correct ? `+${result.points} points.` : ""}
            </strong>{" "}
            {q.explanation}
          </p>
          {q.sourceUrl && (
            <a
              href={q.sourceUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted underline underline-offset-4"
            >
              Source : {q.sourceLabel ?? "en savoir plus"} <Icon name="external" size={14} />
            </a>
          )}
        </div>
      )}

      <div className="mt-auto pt-5">
        {revealed ? (
          <Button className="w-full" onClick={onNext} autoFocus>
            {nextPlayer ? `Au tour de ${nextPlayer.name}` : "Voir les résultats"} <Icon name="arrowRight" />
          </Button>
        ) : (
          <p className="py-4 text-center text-sm font-semibold text-muted">
            {remainingMs === null ? "Prends ton temps." : "Réponds avant la fin du chrono."}
          </p>
        )}
      </div>
    </section>
  );
}

/* ─── Barre de jeu ───────────────────────────────────────────────────── */
interface GameBarProps {
  state: AnswerState;
  remainingMs: number | null;
  onMenu: () => void;
}

export function GameBar({ state, remainingMs, onMenu }: GameBarProps) {
  const turn = state.turns[state.turnIndex];
  const player = state.players.find((p) => p.id === turn?.playerId);
  const showQuestionInfo = state.phase === "question" || state.phase === "reveal";
  const totalMs = (state.settings.timerSeconds ?? 0) * 1000;
  return (
    <header className="flex items-center gap-3 py-2">
      {showQuestionInfo && player ? (
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Token avatar={player.avatar} size={38} />
          <div className="min-w-0 leading-tight">
            <div className="truncate font-display text-lg font-extrabold">{player.name}</div>
            <div className="text-xs font-bold text-muted">
              Question {state.turnIndex + 1} sur {state.turns.length}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 font-display text-lg font-extrabold">Quiz</div>
      )}
      {state.phase === "question" && remainingMs !== null && (
        <TimerRing remainingMs={remainingMs} totalMs={totalMs} paused={state.pausedRemainingMs !== null} size={64} />
      )}
      <button
        type="button"
        onClick={onMenu}
        aria-label={state.phase === "question" && state.deadline !== null ? "Mettre en pause" : "Menu de la partie"}
        className="press inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface shadow-soft"
      >
        <Icon name="pause" strokeWidth={2.6} />
      </button>
    </header>
  );
}

/* ─── Menu pause / quitter ───────────────────────────────────────────── */
export function PauseDialog({ timed, onResume, onQuit }: { timed: boolean; onResume: () => void; onQuit: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6" onKeyDown={(e) => e.key === "Escape" && onResume()}>
      <div role="dialog" aria-modal="true" aria-labelledby="pause-title" className="anim-fade-up w-full max-w-xs rounded-[28px] bg-surface p-6 text-center shadow-soft">
        <h2 id="pause-title" className="font-display text-4xl font-black tracking-[-0.03em]">
          Pause
        </h2>
        <p className="mt-2 text-sm text-muted">
          {timed ? "Le chrono est figé. On reprend quand tout le monde est revenu." : "On reprend quand tout le monde est revenu."}
        </p>
        <Button className="mt-6 w-full" onClick={onResume} autoFocus>
          Reprendre
        </Button>
        <Button variant="ghost" size="md" className="mt-3 w-full" onClick={onQuit}>
          Quitter la partie
        </Button>
      </div>
    </div>
  );
}
