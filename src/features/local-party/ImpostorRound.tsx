"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Token } from "@/components/ui/Token";
import { roleOf, type DeduceAction, type DeduceState } from "@/engine/mechanics/deduce/reducer";

interface Props {
  state: DeduceState;
  onAction: (action: DeduceAction) => void;
}

/** L'Imposteur : distribution secrète des rôles, indices, vote au doigt, révélation. */
export function ImpostorRound({ state, onAction }: Props) {
  const nameOf = (id: string) => state.players.find((p) => p.id === id)!;

  if (state.phase === "roles") {
    const player = nameOf(state.order[state.revealIndex]);
    const progress = `Rôle ${state.revealIndex + 1} sur ${state.order.length}`;
    if (!state.roleVisible) {
      return (
        <section className="flex flex-1 flex-col items-center justify-center text-center">
          <Token avatar={player.avatar} size={104} drop />
          <p className="mt-7 text-base font-bold text-muted">{progress}</p>
          <p className="mt-1 text-lg font-bold">Passe le téléphone à</p>
          <h1 className="mt-1 font-display text-6xl leading-none font-black tracking-[-0.04em] break-words">{player.name}</h1>
          <p className="mt-4 max-w-xs text-sm text-muted">Les autres, on détourne les yeux.</p>
          <Button className="mt-10 w-full max-w-sm" onClick={() => onAction({ type: "show_role" })} autoFocus>
            C&apos;est moi, {player.name} · voir mon rôle
          </Button>
        </section>
      );
    }
    const role = roleOf(state, player.id);
    return (
      <section className="flex flex-1 flex-col items-center justify-center text-center" aria-live="polite">
        <motion.div
          initial={{ rotateY: 90, opacity: 0 }}
          animate={{ rotateY: 0, opacity: 1 }}
          transition={{ type: "spring", bounce: 0.35, duration: 0.6 }}
          className={`w-full max-w-sm rounded-[32px] px-6 py-10 shadow-piece ${role.impostor ? "bg-ink text-bg" : "bg-sage text-piece-ink"}`}
        >
          {role.impostor ? (
            <>
              <p className="text-sm font-bold opacity-80">{player.name}, tu es…</p>
              <h1 className="mt-2 font-display text-5xl font-black tracking-[-0.03em]">L&apos;imposteur</h1>
              <p className="mt-4 text-[15px] leading-snug">Tu n&apos;as pas de mot. Écoute les indices des autres et fais comme si tu savais.</p>
            </>
          ) : (
            <>
              <p className="text-sm font-bold">{player.name}, ton mot secret :</p>
              <h1 className="mt-2 font-display text-5xl leading-tight font-black tracking-[-0.03em] break-words">{role.word}</h1>
              <p className="mt-4 text-[15px] leading-snug">Tu donneras un indice qui prouve que tu le connais, sans le dire.</p>
            </>
          )}
        </motion.div>
        <Button className="mt-8 w-full max-w-sm" onClick={() => onAction({ type: "hide_role" })} autoFocus>
          J&apos;ai vu, je cache
        </Button>
      </section>
    );
  }

  if (state.phase === "clues") {
    const first = nameOf(state.firstSpeaker);
    return (
      <section className="flex flex-1 flex-col" aria-labelledby="clues-title">
        <h1 id="clues-title" className="font-display text-[30px] leading-tight font-extrabold tracking-[-0.03em]">
          Tour des indices
        </h1>
        <div className="mt-4 flex items-center gap-3 rounded-[22px] bg-surface p-4 shadow-soft">
          <Token avatar={first.avatar} size={44} />
          <p className="text-[15px] leading-snug">
            <strong>{first.name}</strong> commence. On tourne ensuite autour de la table.
          </p>
        </div>
        <ul className="mt-4 flex flex-col gap-2 text-[15px] leading-snug">
          <li className="rounded-[18px] bg-table p-3">Chacun dit un seul mot ou une courte phrase en lien avec son mot.</li>
          <li className="rounded-[18px] bg-table p-3">Ni trop précis (l&apos;imposteur devinerait), ni trop vague (vous seriez suspect).</li>
          <li className="rounded-[18px] bg-table p-3">Puis discutez librement : qui vous semble louche ?</li>
        </ul>
        <div className="mt-auto pt-6">
          <Button className="w-full" onClick={() => onAction({ type: "start_vote" })}>
            Passer au vote <Icon name="arrowRight" />
          </Button>
        </div>
      </section>
    );
  }

  if (state.phase === "vote") {
    return (
      <section className="flex flex-1 flex-col" aria-labelledby="vote-title">
        <h1 id="vote-title" className="font-display text-[30px] leading-tight font-extrabold tracking-[-0.03em]">
          3, 2, 1… pointez !
        </h1>
        <p className="mt-2 text-[15px] leading-snug text-muted">
          Au signal, tout le monde pointe du doigt l&apos;imposteur. Touchez le joueur le plus désigné. En cas d&apos;égalité, revotez entre les ex æquo.
        </p>
        <ul className="mt-5 grid grid-cols-2 gap-2.5" aria-label="Joueur désigné">
          {state.players.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onAction({ type: "accuse", playerId: p.id })}
                className="press flex min-h-14 w-full items-center gap-2.5 rounded-[20px] bg-surface p-2 pr-3 text-left font-bold shadow-soft"
              >
                <Token avatar={p.avatar} size={38} />
                <span className="min-w-0 truncate">{p.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  }

  return <Verdict state={state} onAction={onAction} />;
}

function Verdict({ state, onAction }: Props) {
  const [wordShown, setWordShown] = useState(false);
  const nameOf = (id: string) => state.players.find((p) => p.id === id)!;
  const impostor = nameOf(state.impostorId);
  const accused = state.accusedId ? nameOf(state.accusedId) : null;
  const caught = state.accusedId === state.impostorId;
  // Démasqué : le mot reste caché tant que l'imposteur n'a pas tenté sa dernière chance.
  const showWord = !caught || wordShown;
  return (
    <section className="flex flex-1 flex-col" aria-labelledby="verdict-title">
      <motion.div
        initial={{ scale: 0.7, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.45 }}
        className={`rounded-[28px] p-5 shadow-piece ${caught ? "bg-sage text-piece-ink" : "bg-ink text-bg"}`}
      >
        <p className="text-sm font-bold opacity-80">{caught ? "Démasqué !" : "Raté !"}</p>
        <h1 id="verdict-title" className="mt-1 font-display text-[30px] leading-tight font-black tracking-[-0.03em]">
          {caught ? `${impostor.name} était bien l'imposteur.` : `${accused?.name} n'était pas l'imposteur. C'était ${impostor.name} !`}
        </h1>
        {showWord && (
          <p className="mt-3 text-[15px]">
            Le mot était <strong>{state.word}</strong>
            {state.impostorWord ? (
              <>
                {" "}
                ; l&apos;imposteur avait <strong>{state.impostorWord}</strong>
              </>
            ) : null}
            .
          </p>
        )}
      </motion.div>
      <div className="mt-auto flex flex-col gap-3 pt-6">
        {caught && !wordShown && (
          <>
            <p className="text-center text-[15px] font-semibold">Dernière chance : {impostor.name}, dis à voix haute le mot des autres.</p>
            <Button onClick={() => setWordShown(true)} autoFocus>
              Révéler le mot
            </Button>
          </>
        )}
        {caught && wordShown && (
          <>
            <Button onClick={() => onAction({ type: "last_chance", guessed: true })}>Mot trouvé · +50 pour {impostor.name}</Button>
            <Button variant="secondary" size="md" onClick={() => onAction({ type: "last_chance", guessed: false })}>
              Mot pas trouvé
            </Button>
          </>
        )}
        {!caught && (
          <Button onClick={() => onAction({ type: "finish" })} autoFocus>
            {impostor.name} remporte la manche <Icon name="arrowRight" />
          </Button>
        )}
      </div>
    </section>
  );
}
