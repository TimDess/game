"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Token } from "@/components/ui/Token";
import type { Player, PlayerId } from "@/engine/core/types";
import type { HostAction, HostState } from "@/engine/mechanics/host/reducer";
import type { SongRoundItem } from "@/games/blind-test/setup";
import type { SoundRoundItem } from "@/games/reconnais-le-son/setup";
import { t } from "@/i18n";
import { useSound, youtubeSearchUrl } from "@/media";
import { Handoff } from "./GameScreens";

/** Choix des joueurs qui ont trouvé (pastilles à cocher), commun aux deux jeux. */
function Finders({ players, label, onValidate, nobody, validate }: { players: Player[]; label: string; onValidate: (ids: PlayerId[]) => void; nobody: string; validate: (n: number) => string }) {
  const [selected, setSelected] = useState<Set<PlayerId>>(new Set());
  const toggle = (id: PlayerId) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <>
      <ul className="mt-2 flex flex-wrap gap-2" aria-label={label}>
        {players.map((p) => {
          const on = selected.has(p.id);
          return (
            <li key={p.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggle(p.id)}
                className={`press flex min-h-12 items-center gap-2 rounded-full py-1.5 pr-4 pl-1.5 font-bold shadow-soft transition-colors ${on ? "bg-violet text-on-violet" : "bg-surface text-ink"}`}
              >
                <Token avatar={p.avatar} size={34} />
                {p.name}
                {on && <Icon name="check" size={16} strokeWidth={3} />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto pt-6">
        <Button className="w-full" onClick={() => onValidate(Array.from(selected))}>
          {selected.size === 0 ? nobody : validate(selected.size)}
        </Button>
      </div>
    </>
  );
}

/* ─── Blind test « DJ » ─────────────────────────────────────────────── */
export function BlindTestRound({ state, onAction }: { state: HostState<SongRoundItem>; onAction: (a: HostAction) => void }) {
  const [ready, setReady] = useState(false);
  const dj = state.players.find((p) => p.id === state.hostId)!;
  const song = state.items[state.index];
  const label = t.blindTest.songOf(state.index + 1, state.items.length);
  const guessers = state.players.filter((p) => p.id !== dj.id);

  if (!ready && state.index === 0 && state.phase === "prompt") {
    return <Handoff player={dj} label={t.blindTest.djHandoff} hint={t.blindTest.djHint} onReady={() => setReady(true)} />;
  }

  if (state.phase === "prompt") {
    return (
      <section className="flex flex-1 flex-col" aria-label={label}>
        <p className="text-sm font-bold text-muted">
          {label} · {t.blindTest.dj(dj.name)}
        </p>
        <div className="mt-3 rounded-[20px] bg-ink px-4 py-3 text-bg">
          <p className="text-xs font-bold opacity-80">{t.blindTest.hideScreen}</p>
        </div>
        <div className="anim-fade-up mt-3 rounded-[28px] bg-surface p-5 shadow-soft">
          <p className="text-sm font-bold text-violet">{t.blindTest.playNow}</p>
          <h1 className="mt-1 font-display text-[30px] leading-[1.1] font-black tracking-[-0.03em]">{song.title}</h1>
          <p className="mt-1 text-lg font-semibold">{t.blindTest.byYear(song.artist, song.year)}</p>
        </div>
        <p className="mt-3 px-1 text-xs text-muted">{t.blindTest.noMusicStored}</p>
        <div className="mt-auto pt-6">
          <Button className="w-full" onClick={() => onAction({ type: "reveal" })}>
            {t.blindTest.reveal}
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section key={state.index} className="flex flex-1 flex-col" aria-label={label}>
      <p className="text-sm font-bold text-muted">{label}</p>
      <motion.div initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} className="mt-3 rounded-[28px] bg-rose p-5 text-piece-ink shadow-piece">
        <p className="text-sm font-bold">{t.blindTest.itWas}</p>
        <h1 className="font-display text-[34px] leading-tight font-black tracking-[-0.03em]">{song.title}</h1>
        <p className="mt-1 text-lg font-semibold">{t.blindTest.byYear(song.artist, song.year)}</p>
        <a
          href={youtubeSearchUrl(song.title, song.artist)}
          target="_blank"
          rel="noreferrer noopener"
          className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-surface px-4 text-sm font-bold text-ink"
        >
          {t.blindTest.clip} <Icon name="external" size={14} />
        </a>
      </motion.div>
      <h2 className="mt-5 text-sm font-bold">{t.blindTest.whoFound}</h2>
      <Finders players={guessers} label={t.blindTest.finders} onValidate={(ids) => onAction({ type: "validate", correctPlayerIds: ids })} nobody={t.blindTest.nobody} validate={t.blindTest.validate} />
    </section>
  );
}

/* ─── Reconnais le son ──────────────────────────────────────────────── */
export function SoundRound({ state, onAction }: { state: HostState<SoundRoundItem>; onAction: (a: HostAction) => void }) {
  const item = state.items[state.index];
  const { play, playing, failed } = useSound(item.file);
  const [played, setPlayed] = useState(false);
  const label = t.sound.soundOf(state.index + 1, state.items.length);
  const revealed = state.phase === "reveal";

  return (
    <section key={state.index} className="flex flex-1 flex-col" aria-label={label}>
      <p className="text-sm font-bold text-muted">{label}</p>
      <button
        type="button"
        onClick={() => {
          play();
          setPlayed(true);
        }}
        className={`press mt-3 flex min-h-36 flex-col items-center justify-center gap-2 rounded-[32px] text-piece-ink shadow-piece ${playing ? "bg-butter" : "bg-sky"}`}
      >
        <Icon name="play" size={40} strokeWidth={2.4} />
        <span className="font-display text-2xl font-black">{playing ? t.sound.playing : played ? t.sound.listenAgain : t.sound.listen}</span>
      </button>
      {failed && (
        <p role="alert" className="mt-2 text-sm font-semibold">
          {t.sound.failed}
        </p>
      )}
      {!revealed && <p className="mt-3 text-center text-[15px] font-semibold">{t.sound.shout}</p>}
      <ul className="mt-4 grid grid-cols-2 gap-2">
        {item.options.map((o, i) => (
          <li
            key={o}
            className={`rounded-[18px] p-3 text-center text-[15px] font-bold shadow-soft ${revealed ? (i === item.answerIndex ? "bg-sage text-piece-ink" : "bg-surface opacity-45") : "bg-surface"}`}
          >
            {o}
          </li>
        ))}
      </ul>
      {revealed ? (
        <>
          <p className="mt-3 text-sm text-muted">
            <a href={item.credit.sourceUrl} target="_blank" rel="noreferrer noopener" className="underline underline-offset-4">
              {t.sound.credit(item.credit.author, item.credit.license)}
            </a>
          </p>
          <h2 className="mt-4 text-sm font-bold">{t.sound.whoFound}</h2>
          <Finders players={state.players} label={t.sound.finders} onValidate={(ids) => onAction({ type: "validate", correctPlayerIds: ids })} nobody={t.sound.nobody} validate={t.sound.validate} />
        </>
      ) : (
        <div className="mt-auto pt-6">
          <Button className="w-full" onClick={() => onAction({ type: "reveal" })}>
            {t.sound.reveal}
          </Button>
        </div>
      )}
    </section>
  );
}
