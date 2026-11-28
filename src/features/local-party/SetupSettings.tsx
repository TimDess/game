"use client";

import { Segmented } from "@/components/ui/Pill";
import { Token } from "@/components/ui/Token";
import { getGame } from "@/games/registry";
import type { PartySettings } from "./storage";

interface Props {
  playerCount: number;
  settings: PartySettings;
  onChange: (settings: PartySettings) => void;
}

export function SetupSettings({ playerCount, settings, onChange }: Props) {
  const quiz = getGame("quiz");
  const total = playerCount * settings.questionsPerPlayer;
  const minutes = Math.max(1, Math.round((total * (settings.timerSeconds ?? 25) + total * 8) / 60));
  return (
    <div className="anim-fade-up">
      <h1 className="font-display text-[32px] leading-[1.04] font-extrabold tracking-[-0.035em]">
        On joue <span className="text-violet">à quoi</span> ?
      </h1>

      <div className="mt-5 flex items-center gap-4 rounded-[24px] border-2 border-violet bg-surface p-4 shadow-soft">
        <Token avatar={{ shape: quiz.meta.shape, color: "lilac" }} size={52} />
        <div className="min-w-0">
          <div className="font-display text-xl font-extrabold tracking-[-0.02em]">{quiz.meta.name}</div>
          <p className="text-sm leading-snug text-muted">{quiz.meta.oneLineRule}</p>
        </div>
      </div>
      <p className="mt-3 px-2 text-sm text-muted">
        Le mode Mix et les autres jeux arrivent dans les prochaines versions.
      </p>

      <h2 className="mt-6 mb-2 text-sm font-bold">Questions par joueur</h2>
      <Segmented
        label="Questions par joueur"
        value={String(settings.questionsPerPlayer) as "2" | "3" | "5"}
        options={[
          { value: "2", label: "2" },
          { value: "3", label: "3" },
          { value: "5", label: "5" },
        ]}
        onChange={(v) => onChange({ ...settings, questionsPerPlayer: Number(v) as 2 | 3 | 5 })}
      />

      <h2 className="mt-5 mb-2 text-sm font-bold">Chrono</h2>
      <Segmented
        label="Chrono"
        value={settings.timerSeconds === null ? "off" : String(settings.timerSeconds)}
        options={[
          { value: "off", label: "Sans chrono" },
          { value: "20", label: "20 s" },
          { value: "30", label: "30 s" },
        ]}
        onChange={(v) => onChange({ ...settings, timerSeconds: v === "off" ? null : Number(v) })}
      />

      <div className="mt-6 rounded-[22px] bg-table p-4 text-sm leading-relaxed">
        <strong className="font-bold">Un seul téléphone.</strong> On se le passe à chaque question.
        <br />
        {total} questions au total, environ {minutes} min.
      </div>
    </div>
  );
}
