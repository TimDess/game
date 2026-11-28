"use client";

import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { LOCAL_PARTY_LIMITS } from "@/config/app";
import { randomSeed } from "@/engine/core/rng";
import type { Player } from "@/engine/core/types";
import { reduceAnswer, remainingMs as computeRemaining, type AnswerAction, type AnswerState } from "@/engine/mechanics/answer/reducer";
import { useMotionPreference } from "@/features/theme/usePreferences";
import { createQuizRound } from "@/games/quiz/setup";
import { GameBar, Handoff, PauseDialog, QuestionScreen, RoundIntro } from "./GameScreens";
import { Results } from "./Results";
import { SetupPlayers } from "./SetupPlayers";
import { SetupSettings } from "./SetupSettings";
import { clearParty, loadParty, loadRecentIds, rememberIds, saveParty, type PartySettings, type StoredParty } from "./storage";
import { useNow } from "./useNow";

const DEFAULT_SETTINGS: PartySettings = { questionsPerPlayer: 3, timerSeconds: 20 };

const INITIAL: StoredParty = { v: 1, stage: "setup", setupStep: 0, players: [], settings: DEFAULT_SETTINGS, game: null };

export function LocalParty() {
  const router = useRouter();
  const { motion: motionPref } = useMotionPreference();
  const [party, setParty] = useState<StoredParty>(INITIAL);
  const [restored, setRestored] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const timeoutSent = useRef<number | null>(null);

  // Reprise d'une partie en cours (rechargement, téléphone verrouillé).
  useEffect(() => {
    const saved = loadParty();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setParty(saved);
    setRestored(true);
  }, []);
  useEffect(() => {
    if (restored) saveParty(party);
  }, [party, restored]);

  const game = party.game;
  const timerActive = game?.phase === "question" && game.deadline !== null;
  const now = useNow(Boolean(timerActive));
  const rawRemaining = game && now > 0 ? computeRemaining(game, now) : game?.pausedRemainingMs ?? null;
  const totalMs = (game?.settings.timerSeconds ?? 0) * 1000;
  const remaining = rawRemaining === null ? (timerActive ? totalMs : null) : Math.min(rawRemaining, totalMs);

  const dispatch = useCallback((action: AnswerAction) => {
    setParty((current) => {
      if (!current.game) return current;
      const result = reduceAnswer(current.game, action, { now: Date.now() });
      return result.ok ? { ...current, game: result.state } : current;
    });
  }, []);

  // Fin du chrono : une seule demande de fin par question.
  useEffect(() => {
    if (!game || game.phase !== "question" || game.deadline === null) return;
    if (remaining === 0 && timeoutSent.current !== game.version) {
      timeoutSent.current = game.version;
      dispatch({ type: "timeout" });
    }
  }, [game, remaining, dispatch]);

  const startGame = useCallback((players: Player[], settings: PartySettings, previous?: AnswerState | null) => {
    const recent = loadRecentIds();
    previous?.turns.forEach((t) => recent.add(t.question.id));
    const round = createQuizRound({ players, questionsPerPlayer: settings.questionsPerPlayer, timerSeconds: settings.timerSeconds, seed: randomSeed(), recentIds: recent });
    rememberIds(round.turns.map((t) => t.question.id));
    setNotice(round.turns.length < players.length * settings.questionsPerPlayer ? "La bibliothèque est encore petite : la manche a été raccourcie pour éviter les répétitions." : null);
    setParty({ v: 1, stage: "playing", setupStep: 1, players, settings, game: round });
  }, []);

  const openMenu = () => {
    if (game?.phase === "question" && game.deadline !== null) dispatch({ type: "pause" });
    setMenuOpen(true);
  };
  const closeMenu = () => {
    if (game?.pausedRemainingMs !== null) dispatch({ type: "resume" });
    setMenuOpen(false);
  };
  const quit = () => {
    setMenuOpen(false);
    clearParty();
    setParty({ ...INITIAL, players: party.players, settings: party.settings });
    router.push("/");
  };

  /* ─── Préparation ─────────────────────────────────────────────────── */
  if (party.stage === "setup" || !game) {
    const step = party.setupStep;
    const canContinue = party.players.length >= LOCAL_PARTY_LIMITS.minPlayers;
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (step === 0 ? router.push("/") : setParty({ ...party, setupStep: 0 }))}
            aria-label={step === 0 ? "Retour à l'accueil" : "Étape précédente"}
            className="press inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface shadow-soft"
          >
            <Icon name={step === 0 ? "close" : "arrowLeft"} />
          </button>
          <div role="progressbar" aria-label="Préparation" aria-valuemin={1} aria-valuemax={2} aria-valuenow={step + 1} className="flex flex-1 gap-1.5">
            {[0, 1].map((i) => (
              <span key={i} className={`h-2 flex-1 rounded-full transition-colors ${i <= step ? "bg-violet" : "bg-table"}`} />
            ))}
          </div>
          <span className="w-11 text-right text-sm font-bold text-muted">{step + 1}/2</span>
        </header>

        <main className="flex-1 pt-6">
          {step === 0 ? (
            <SetupPlayers players={party.players} onChange={(players) => setParty({ ...party, players })} />
          ) : (
            <SetupSettings playerCount={party.players.length} settings={party.settings} onChange={(settings) => setParty({ ...party, settings })} />
          )}
        </main>

        <div className="sticky bottom-0 -mx-5 bg-linear-to-t from-bg from-70% to-transparent px-5 pt-6 pb-1">
          {step === 0 ? (
            <>
              {!canContinue && (
                <p className="mb-2 text-center text-sm font-semibold text-muted">Ajoute au moins {LOCAL_PARTY_LIMITS.minPlayers} joueurs.</p>
              )}
              <Button className="w-full" disabled={!canContinue} onClick={() => setParty({ ...party, setupStep: 1 })}>
                Continuer <Icon name="arrowRight" />
              </Button>
            </>
          ) : (
            <Button className="w-full" onClick={() => startGame(party.players, party.settings)}>
              C&apos;est parti · {party.players.length} joueurs
            </Button>
          )}
        </div>
      </div>
    );
  }

  /* ─── Partie ──────────────────────────────────────────────────────── */
  const turn = game.turns[game.turnIndex];
  const currentPlayer = game.players.find((p) => p.id === turn.playerId)!;
  const nextTurn = game.turns[game.turnIndex + 1];
  const nextPlayer = nextTurn ? game.players.find((p) => p.id === nextTurn.playerId) ?? null : null;
  const screenKey = game.phase === "question" || game.phase === "reveal" ? `question-${game.turnIndex}` : `${game.phase}-${game.turnIndex}`;

  return (
    <MotionConfig reducedMotion={motionPref === "reduced" ? "always" : "user"}>
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-x-clip px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {game.phase !== "finished" && <GameBar state={game} remainingMs={remaining} onMenu={openMenu} />}
        {notice && game.phase === "intro" && (
          <p role="status" className="mt-2 rounded-2xl bg-table px-4 py-3 text-sm">
            {notice}
          </p>
        )}
        <main className="flex flex-1 flex-col pt-3">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={screenKey}
              className="flex flex-1 flex-col"
              initial={{ opacity: 0, x: 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -28 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
            >
              {game.phase === "intro" && <RoundIntro state={game} onStart={() => dispatch({ type: "start" })} />}
              {game.phase === "handoff" && (
                <Handoff player={currentPlayer} index={game.turnIndex} total={game.turns.length} onReady={() => dispatch({ type: "begin_turn" })} />
              )}
              {(game.phase === "question" || game.phase === "reveal") && (
                <QuestionScreen
                  state={game}
                  remainingMs={remaining}
                  onAnswer={(choice) => dispatch({ type: "answer", choice })}
                  onNext={() => dispatch({ type: "next" })}
                  nextPlayer={nextPlayer}
                />
              )}
              {game.phase === "finished" && (
                <Results
                  state={game}
                  onRematch={() => startGame(party.players, party.settings, game)}
                  onChangePlayers={() => {
                    clearParty();
                    setParty({ ...INITIAL, players: party.players, settings: party.settings });
                  }}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
        {menuOpen && <PauseDialog timed={game.pausedRemainingMs !== null} onResume={closeMenu} onQuit={quit} />}
      </div>
    </MotionConfig>
  );
}
