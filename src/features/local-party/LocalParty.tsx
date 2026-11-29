"use client";

import { loadPublishedContent } from "@/content/remote";
import { getBrowserClient } from "@/lib/supabase/browser";
import { recordParty } from "@/features/account/sync";
import { currentAccount } from "@/features/account/store";
import { t } from "@/i18n";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { LOCAL_PARTY_LIMITS } from "@/config/app";
import { randomSeed } from "@/engine/core/rng";
import type { GameId, Player } from "@/engine/core/types";
import { GAMES } from "@/games/registry";
import { remainingMs as computeRemaining, type AnswerAction } from "@/engine/mechanics/answer/reducer";
import { performRemainingMs, type PerformAction } from "@/engine/mechanics/perform/reducer";
import { useMotionPreference } from "@/features/theme/usePreferences";
import { createParty, reduceParty, type PartyAction, type PartySettings } from "@/games/party";
import { roundContentIds, type RoundAction } from "@/games/rounds";
import { ChronoRound } from "./ChronoRound";
import { BlindTestRound, SoundRound } from "./HostRounds";
import { EstimateRound } from "./EstimateRound";
import { GameBar, Handoff, PauseDialog, QuestionScreen } from "./GameScreens";
import { ImpostorRound } from "./ImpostorRound";
import { InfoIntoxRound } from "./InfoIntoxRound";
import { MajorityRound } from "./MajorityRound";
import { Intermission, PartyBar, PartyRoundIntro } from "./PartyScreens";
import { PerformRound } from "./PerformRound";
import { Results } from "./Results";
import { SetupPlayers } from "./SetupPlayers";
import { SetupSettings } from "./SetupSettings";
import { clearParty, loadParty, loadRecentIds, rememberIds, saveParty, type StoredParty } from "./storage";
import { useNow } from "./useNow";
import { WhoAmIRound } from "./WhoAmIRound";

const DEFAULT_SETTINGS: PartySettings = { mode: "mix", format: "standard", difficulty: 3, timerSeconds: 20 };

const INITIAL: StoredParty = { v: 2, stage: "setup", setupStep: 0, players: [], settings: DEFAULT_SETTINGS, party: null };

export function LocalParty() {
  const router = useRouter();
  const { motion: motionPref } = useMotionPreference();
  const [stored, setStored] = useState<StoredParty>(INITIAL);
  const [restored, setRestored] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const timeoutSent = useRef<number | null>(null);

  // Contenus publiés en base (administration) : ajoutés aux pioches s'ils sont disponibles.
  useEffect(() => {
    void loadPublishedContent();
  }, []);

  // Reprise d'une partie en cours (rechargement, téléphone verrouillé),
  // ou nouvelle préparation avec le jeu choisi dans la ludothèque (`/jouer?jeu=<id>`).
  useEffect(() => {
    const saved = loadParty();
    const chosen = new URLSearchParams(window.location.search).get("jeu");
    if (chosen && chosen in GAMES) {
      const players = saved?.players ?? [];
      const settings = { ...(saved?.settings ?? DEFAULT_SETTINGS), mode: chosen as GameId, preset: undefined };
      clearParty();
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStored({ ...INITIAL, players, settings, setupStep: players.length >= GAMES[chosen as GameId].capabilities.players.min ? 1 : 0 });
      window.history.replaceState(null, "", window.location.pathname);
    } else if (saved) setStored(saved);
    setRestored(true);
  }, []);
  useEffect(() => {
    if (restored) saveParty(stored);
  }, [stored, restored]);

  const party = stored.party;
  const round = party?.phase === "playing" ? party.round : null;
  const quiz = round?.gameId === "quiz" ? round.state : null;
  const perform = round?.gameId === "fais-le-deviner" ? round.state : null;
  const timerActive = (quiz?.phase === "question" && quiz.deadline !== null) || (perform?.phase === "active" && perform.deadline !== null);
  const now = useNow(Boolean(timerActive));
  const totalMs = quiz ? (quiz.settings.timerSeconds ?? 0) * 1000 : perform ? perform.turnSeconds * 1000 : 0;
  const rawRemaining = quiz
    ? now > 0
      ? computeRemaining(quiz, now)
      : quiz.pausedRemainingMs
    : perform
      ? now > 0
        ? performRemainingMs(perform, now)
        : perform.pausedRemainingMs
      : null;
  const remaining = rawRemaining === null ? (timerActive ? totalMs : null) : Math.min(rawRemaining, totalMs);

  const dispatch = useCallback((action: PartyAction) => {
    setStored((current) => {
      if (!current.party) return current;
      const result = reduceParty(current.party, action, { now: Date.now() }, loadRecentIds());
      if (!result.ok) return current;
      // Mémorise les contenus de chaque nouvelle manche pour éviter de les revoir trop tôt.
      if (action.type === "next_round" && result.state.round && result.state.round !== current.party.round) {
        rememberIds(roundContentIds(result.state.round));
      }
      return { ...current, party: result.state };
    });
  }, []);
  const dispatchRound = useCallback((action: RoundAction) => dispatch({ type: "round", action }), [dispatch]);
  const dispatchQuiz = useCallback((action: AnswerAction) => dispatchRound({ gameId: "quiz", action }), [dispatchRound]);
  const dispatchPerform = useCallback((action: PerformAction) => dispatchRound({ gameId: "fais-le-deviner", action }), [dispatchRound]);

  // Fin du chrono : une seule demande de fin par question.
  useEffect(() => {
    if (!quiz || quiz.phase !== "question" || quiz.deadline === null) return;
    if (remaining === 0 && timeoutSent.current !== quiz.version) {
      timeoutSent.current = quiz.version;
      dispatchQuiz({ type: "timeout" });
    }
  }, [quiz, remaining, dispatchQuiz]);
  useEffect(() => {
    if (!perform || perform.phase !== "active" || perform.deadline === null) return;
    if (remaining === 0 && timeoutSent.current !== perform.version + 100000) {
      timeoutSent.current = perform.version + 100000;
      dispatchPerform({ type: "timeout" });
    }
  }, [perform, remaining, dispatchPerform]);

  // Partie terminée et joueur connecté : le résumé rejoint l'historique du compte (une seule fois).
  const recorded = useRef<string | null>(null);
  useEffect(() => {
    if (party?.phase !== "finished" || party.history.length === 0) return;
    const key = `${party.seed}-${party.history.length}`;
    if (recorded.current === key) return;
    recorded.current = key;
    const account = currentAccount();
    const client = getBrowserClient();
    if (account.status === "signed-in" && client) void recordParty(client, party);
  }, [party]);

  const startParty = useCallback((players: Player[], settings: PartySettings) => {
    const p = createParty({ players, settings, seed: randomSeed(), recentIds: loadRecentIds() });
    if (p.round) rememberIds(roundContentIds(p.round));
    setStored({ v: 2, stage: "playing", setupStep: 1, players, settings, party: p });
  }, []);

  const openMenu = () => {
    if (quiz?.phase === "question" && quiz.deadline !== null) dispatchQuiz({ type: "pause" });
    if (perform?.phase === "active" && perform.deadline !== null) dispatchPerform({ type: "pause" });
    setMenuOpen(true);
  };
  const closeMenu = () => {
    if (quiz && quiz.pausedRemainingMs !== null) dispatchQuiz({ type: "resume" });
    if (perform && perform.pausedRemainingMs !== null) dispatchPerform({ type: "resume" });
    setMenuOpen(false);
  };
  const backToSetup = () => {
    clearParty();
    setStored({ ...INITIAL, players: stored.players, settings: stored.settings, setupStep: 1 });
  };
  const quit = () => {
    setMenuOpen(false);
    clearParty();
    setStored({ ...INITIAL, players: stored.players, settings: stored.settings });
    router.push("/");
  };

  /* ─── Préparation ─────────────────────────────────────────────────── */
  if (stored.stage === "setup" || !party) {
    const step = stored.setupStep;
    const canContinue = stored.players.length >= LOCAL_PARTY_LIMITS.minPlayers;
    // Un jeu choisi peut demander plus de joueurs que le minimum (Blind test DJ : 3).
    const modeMin = stored.settings.mode === "mix" ? LOCAL_PARTY_LIMITS.minPlayers : GAMES[stored.settings.mode].capabilities.players.min;
    const canStart = stored.players.length >= modeMin;
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (step === 0 ? router.push("/") : setStored({ ...stored, setupStep: 0 }))}
            aria-label={step === 0 ? t.setup.backHome : t.setup.previousStep}
            className="press inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-surface shadow-soft"
          >
            <Icon name={step === 0 ? "close" : "arrowLeft"} />
          </button>
          <div role="progressbar" aria-label={t.setup.progress} aria-valuemin={1} aria-valuemax={2} aria-valuenow={step + 1} className="flex flex-1 gap-1.5">
            {[0, 1].map((i) => (
              <span key={i} className={`h-2 flex-1 rounded-full transition-colors ${i <= step ? "bg-violet" : "bg-table"}`} />
            ))}
          </div>
          <span className="w-11 text-right text-sm font-bold text-muted">{step + 1}/2</span>
        </header>

        <main className="flex-1 pt-6">
          {step === 0 ? (
            <SetupPlayers players={stored.players} onChange={(players) => setStored({ ...stored, players })} onLoadTable={(table) => setStored({ ...stored, players: table.players, settings: { ...DEFAULT_SETTINGS, ...table.settings } })} />
          ) : (
            <SetupSettings players={stored.players} settings={stored.settings} onChange={(settings) => setStored({ ...stored, settings })} />
          )}
        </main>

        <div className="sticky bottom-0 -mx-5 bg-linear-to-t from-bg from-70% to-transparent px-5 pt-6 pb-1">
          {step === 0 ? (
            <>
              {!canContinue && <p className="mb-2 text-center text-sm font-semibold text-muted">{t.setup.minPlayers(LOCAL_PARTY_LIMITS.minPlayers)}</p>}
              <Button className="w-full" disabled={!canContinue} onClick={() => setStored({ ...stored, setupStep: 1 })}>
                {t.common.continue} <Icon name="arrowRight" />
              </Button>
            </>
          ) : (
            <>
              {!canStart && <p className="mb-2 text-center text-sm font-semibold text-muted">{t.setup.minPlayersFor(GAMES[stored.settings.mode as GameId].meta.name, modeMin)}</p>}
              <Button className="w-full" disabled={!canStart} onClick={() => startParty(stored.players, stored.settings)}>
                {t.setup.start(stored.players.length)}
              </Button>
            </>
          )}
        </div>
      </div>
    );
  }

  /* ─── Partie ──────────────────────────────────────────────────────── */
  const quizPlaying = quiz && (quiz.phase === "question" || quiz.phase === "reveal");
  let screenKey: string = `${party.phase}-${party.roundIndex}`;
  if (round?.gameId === "quiz") screenKey += `-${quiz!.phase === "reveal" ? "question" : quiz!.phase}-${quiz!.turnIndex}`;
  if (round?.gameId === "info-intox") screenKey += `-${round.state.index}`;
  if (round?.gameId === "juste-chiffre") screenKey += `-${round.state.phase}-${round.state.turn}`;
  if (round?.gameId === "qui-suis-je") screenKey += `-${round.state.phase === "reading" ? "r" : round.state.phase}-${round.state.index}`;
  if (round?.gameId === "fais-le-deviner") screenKey += `-${round.state.phase}-${round.state.turn}`;
  if (round?.gameId === "imposteur") screenKey += `-${round.state.phase}-${round.state.revealIndex}-${round.state.roleVisible}`;
  if (round?.gameId === "chronologie") screenKey += `-${round.state.phase === "reveal" ? "ordering" : round.state.phase}-${round.state.turnIndex}`;
  if (round?.gameId === "la-majorite") screenKey += `-${round.state.phase}-${round.state.index}`;
  if (round?.gameId === "blind-test" || round?.gameId === "reconnais-le-son") screenKey += `-${round.state.phase}-${round.state.index}`;

  let content: React.ReactNode = null;
  if (party.phase === "round_intro") content = <PartyRoundIntro party={party} onStart={() => dispatch({ type: "begin_round" })} />;
  else if (party.phase === "intermission")
    content = (
      <Intermission
        party={party}
        onNext={() => dispatch({ type: "next_round" })}
        onEnd={() => dispatch({ type: "end_party" })}
        onDifficulty={(difficulty) => dispatch({ type: "update_settings", settings: { difficulty } })}
      />
    );
  else if (party.phase === "finished")
    content = <Results party={party} onRematch={() => startParty(stored.players, stored.settings)} onChangePlayers={backToSetup} />;
  else if (round?.gameId === "quiz" && quiz) {
    const turn = quiz.turns[quiz.turnIndex];
    const current = quiz.players.find((p) => p.id === turn.playerId)!;
    const nextTurn = quiz.turns[quiz.turnIndex + 1];
    const nextPlayer = nextTurn ? quiz.players.find((p) => p.id === nextTurn.playerId) ?? null : null;
    content =
      quiz.phase === "handoff" ? (
        <Handoff player={current} label={t.quiz.questionOf(quiz.turnIndex + 1, quiz.turns.length)} onReady={() => dispatchQuiz({ type: "begin_turn" })} />
      ) : (
        <QuestionScreen state={quiz} remainingMs={remaining} onAnswer={(choice) => dispatchQuiz({ type: "answer", choice })} onNext={() => dispatchQuiz({ type: "next" })} nextPlayer={nextPlayer} />
      );
  } else if (round?.gameId === "info-intox") content = <InfoIntoxRound state={round.state} onAction={(action) => dispatchRound({ gameId: "info-intox", action })} />;
  else if (round?.gameId === "juste-chiffre") content = <EstimateRound state={round.state} onAction={(action) => dispatchRound({ gameId: "juste-chiffre", action })} />;
  else if (round?.gameId === "qui-suis-je") content = <WhoAmIRound state={round.state} onAction={(action) => dispatchRound({ gameId: "qui-suis-je", action })} />;
  else if (round?.gameId === "fais-le-deviner") content = <PerformRound state={round.state} remainingMs={remaining} onAction={dispatchPerform} />;
  else if (round?.gameId === "imposteur") content = <ImpostorRound state={round.state} onAction={(action) => dispatchRound({ gameId: "imposteur", action })} />;
  else if (round?.gameId === "chronologie") content = <ChronoRound state={round.state} onAction={(action) => dispatchRound({ gameId: "chronologie", action })} />;
  else if (round?.gameId === "la-majorite") content = <MajorityRound state={round.state} onAction={(action) => dispatchRound({ gameId: "la-majorite", action })} />;
  else if (round?.gameId === "blind-test") content = <BlindTestRound state={round.state} onAction={(action) => dispatchRound({ gameId: "blind-test", action })} />;
  else if (round?.gameId === "reconnais-le-son") content = <SoundRound state={round.state} onAction={(action) => dispatchRound({ gameId: "reconnais-le-son", action })} />;

  return (
    <MotionConfig reducedMotion={motionPref === "reduced" ? "always" : "user"}>
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-x-clip px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {party.phase !== "finished" &&
          (quizPlaying ? <GameBar state={quiz!} remainingMs={remaining} onMenu={openMenu} /> : <PartyBar party={party} onMenu={openMenu} />)}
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
              {content}
            </motion.div>
          </AnimatePresence>
        </main>
        {menuOpen && (
          <PauseDialog
            timed={Boolean((quiz && quiz.pausedRemainingMs !== null) || (perform && perform.pausedRemainingMs !== null))}
            onResume={closeMenu}
            onQuit={quit}
            onEnd={
              party.history.length > 0
                ? () => {
                    setMenuOpen(false);
                    dispatch({ type: "end_party" });
                  }
                : undefined
            }
          />
        )}
      </div>
    </MotionConfig>
  );
}
