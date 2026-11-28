"use client";

import { DifficultySlider } from "@/components/ui/DifficultySlider";
import { Segmented } from "@/components/ui/Pill";
import { Token } from "@/components/ui/Token";
import type { GameId } from "@/engine/core/types";
import { compatibleGames, FORMAT_ROUNDS, type PartyFormat } from "@/engine/mix/compose";
import type { PartySettings } from "@/games/party";
import { GAME_LIST } from "@/games/registry";
import { GAME_TOKEN_COLOR } from "@/games/colors";

interface Props {
  playerCount: number;
  settings: PartySettings;
  onChange: (settings: PartySettings) => void;
}


const FORMAT_LABEL: Record<PartyFormat, string> = { quick: "Rapide", standard: "Standard", evening: "Soirée", free: "Libre" };

export function SetupSettings({ playerCount, settings, onChange }: Props) {
  const games = compatibleGames(
    GAME_LIST.map((g) => ({ id: g.id, family: g.meta.family, players: g.capabilities.players, supports: g.capabilities.supports })),
    playerCount,
    "shared",
  ).map((c) => GAME_LIST.find((g) => g.id === c.id)!);
  const rounds = FORMAT_ROUNDS[settings.format];
  const usesTimer = settings.mode === "mix" || settings.mode === "quiz";
  const select = (mode: "mix" | GameId) => onChange({ ...settings, mode });

  return (
    <div className="anim-fade-up">
      <h1 className="font-display text-[32px] leading-[1.04] font-extrabold tracking-[-0.035em]">
        On joue <span className="text-violet">à quoi</span> ?
      </h1>

      <div role="radiogroup" aria-label="Mode de jeu" className="mt-5 flex flex-col gap-2.5">
        <button
          type="button"
          role="radio"
          aria-checked={settings.mode === "mix"}
          onClick={() => select("mix")}
          className={`press flex items-center gap-4 rounded-[24px] border-2 bg-surface p-4 text-left shadow-soft ${settings.mode === "mix" ? "border-violet" : "border-transparent"}`}
        >
          <span aria-hidden className="relative h-[52px] w-[52px] shrink-0">
            <Token avatar={{ shape: "round", color: "lilac" }} size={34} className="absolute top-0 left-0" />
            <Token avatar={{ shape: "tile", color: "butter" }} size={28} className="absolute right-0 bottom-0" />
            <Token avatar={{ shape: "arch", color: "sky" }} size={22} className="absolute right-0 top-0" />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 font-display text-xl font-extrabold tracking-[-0.02em]">
              Mix <span className="rounded-full bg-violet px-2 py-0.5 font-sans text-[11px] font-bold text-on-violet">Recommandé</span>
            </span>
            <span className="block text-sm leading-snug text-muted">Un jeu différent à chaque manche, tiré au sort.</span>
          </span>
        </button>
        <p className="mt-2 px-2 text-sm font-bold">Ou un seul jeu</p>
        {games.map((g) => (
          <button
            key={g.id}
            type="button"
            role="radio"
            aria-checked={settings.mode === g.id}
            onClick={() => select(g.id)}
            className={`press flex items-center gap-3 rounded-[22px] border-2 bg-surface p-3 text-left shadow-soft ${settings.mode === g.id ? "border-violet" : "border-transparent"}`}
          >
            <Token avatar={{ shape: g.meta.shape, color: GAME_TOKEN_COLOR[g.meta.color] }} size={40} />
            <span className="min-w-0">
              <span className="block font-display text-lg font-extrabold">{g.meta.name}</span>
              <span className="block text-sm leading-snug text-muted">{g.meta.tagline}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="mt-6">
        <DifficultySlider value={settings.difficulty} onChange={(difficulty) => onChange({ ...settings, difficulty })} />
      </div>

      <h2 className="mt-6 mb-2 text-sm font-bold">Durée</h2>
      <Segmented
        label="Durée"
        value={settings.format}
        options={(Object.keys(FORMAT_LABEL) as PartyFormat[]).map((f) => ({ value: f, label: FORMAT_LABEL[f] }))}
        onChange={(format) => onChange({ ...settings, format })}
      />
      <p className="mt-2 px-2 text-sm text-muted">
        {rounds === null ? "Pas de limite : vous arrêtez quand vous voulez." : `${rounds} manches, environ ${rounds * 3} minutes.`}
      </p>

      {usesTimer && (
        <>
          <h2 className="mt-5 mb-2 text-sm font-bold">Chrono du quiz</h2>
          <Segmented
            label="Chrono du quiz"
            value={settings.timerSeconds === null ? "off" : String(settings.timerSeconds)}
            options={[
              { value: "off", label: "Sans chrono" },
              { value: "20", label: "20 s" },
              { value: "30", label: "30 s" },
            ]}
            onChange={(v) => onChange({ ...settings, timerSeconds: v === "off" ? null : Number(v) })}
          />
        </>
      )}

      <div className="mt-6 rounded-[22px] bg-table p-4 text-sm leading-relaxed">
        <strong className="font-bold">Un seul téléphone.</strong> Il passe de main en main, ou reste au centre selon le jeu.
      </div>
    </div>
  );
}
