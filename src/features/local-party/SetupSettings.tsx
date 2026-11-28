"use client";

import { t } from "@/i18n";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { DifficultySlider } from "@/components/ui/DifficultySlider";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/ui/Pill";
import { Token, tokenColorClass } from "@/components/ui/Token";
import { contentCountByCategory } from "@/content";
import { CATEGORIES, type CategoryId } from "@/content/categories";
import { tableDecades, type GenerationStrategy } from "@/engine/core/generations";
import type { GameId, Player } from "@/engine/core/types";
import { compatibleGames, FORMAT_ROUNDS, type PartyFormat } from "@/engine/mix/compose";
import { GAME_TOKEN_COLOR } from "@/games/colors";
import { buildTeams, MIN_TEAM_PLAYERS, type Participation, type PartySettings } from "@/games/party";
import { GAME_LIST } from "@/games/registry";
import { MAX_TABLE_NAME, saveTable } from "./savedTables";

interface Props {
  players: Player[];
  settings: PartySettings;
  onChange: (settings: PartySettings) => void;
}

const FORMAT_LABEL: Record<PartyFormat, string> = t.setup.formats;

const GENERATION_LABEL: Record<GenerationStrategy, { label: string; hint: string }> = t.setup.generationStrategies;

/** Thèmes disponibles (au moins quelques contenus), triés par nombre de contenus. */
const AVAILABLE_THEMES = Object.entries(contentCountByCategory())
  .filter(([id, n]) => n >= 3 && id in CATEGORIES)
  .sort((a, b) => b[1] - a[1])
  .map(([id]) => id as CategoryId);

export function SetupSettings({ players, settings, onChange }: Props) {
  const playerCount = players.length;
  const participation: Participation = settings.participation ?? "solo";
  const generation: GenerationStrategy = settings.generation ?? "universal";
  const themes = settings.categories ?? [];
  const teams = participation === "teams" ? buildTeams(players) : [];
  const [moreOpen, setMoreOpen] = useState(false);
  const games = compatibleGames(
    GAME_LIST.map((g) => ({ id: g.id, family: g.meta.family, players: g.capabilities.players, supports: g.capabilities.supports })),
    playerCount,
    "shared",
  ).map((c) => GAME_LIST.find((g) => g.id === c.id)!);
  const rounds = FORMAT_ROUNDS[settings.format];
  const usesTimer = settings.mode === "mix" || settings.mode === "quiz";
  const knownAges = tableDecades(players).length > 0;
  const isGenerations = settings.preset === "generations";

  const selectMix = () => onChange({ ...settings, mode: "mix", preset: undefined });
  const selectGenerations = () =>
    onChange({ ...settings, mode: "mix", preset: "generations", generation: "crossed", participation: playerCount >= 2 ? "coop" : participation });
  const selectGame = (mode: GameId) => onChange({ ...settings, mode, preset: undefined });
  const toggleTheme = (id: CategoryId) =>
    onChange({ ...settings, categories: themes.includes(id) ? themes.filter((theme) => theme !== id) : [...themes, id] });

  const summary = [
    themes.length === 0 ? t.setup.allThemes : t.setup.themesCount(themes.length),
    GENERATION_LABEL[generation].label,
    usesTimer ? (settings.timerSeconds === null ? t.setup.noTimer : t.setup.timerSummary(settings.timerSeconds)) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const card = (checked: boolean) =>
    `press flex items-center gap-4 rounded-[24px] border-2 bg-surface p-4 text-left shadow-soft ${checked ? "border-violet" : "border-transparent"}`;

  return (
    <div className="anim-fade-up">
      <h1 className="font-display text-[32px] leading-[1.04] font-extrabold tracking-[-0.035em]">
        {t.setup.settingsTitleStart}
        <span className="text-violet">{t.setup.settingsTitleHighlight}</span>
        {t.setup.settingsTitleEnd}
      </h1>

      <div role="radiogroup" aria-label={t.setup.mode} className="mt-5 flex flex-col gap-2.5">
        <button type="button" role="radio" aria-checked={settings.mode === "mix" && !isGenerations} onClick={selectMix} className={card(settings.mode === "mix" && !isGenerations)}>
          <span aria-hidden className="relative h-[52px] w-[52px] shrink-0">
            <Token avatar={{ shape: "round", color: "lilac" }} size={34} className="absolute top-0 left-0" />
            <Token avatar={{ shape: "tile", color: "butter" }} size={28} className="absolute right-0 bottom-0" />
            <Token avatar={{ shape: "arch", color: "sky" }} size={22} className="absolute top-0 right-0" />
          </span>
          <span className="min-w-0">
            <span className="flex items-center gap-2 font-display text-xl font-extrabold tracking-[-0.02em]">
              {t.setup.mix} <span className="rounded-full bg-violet px-2 py-0.5 font-sans text-[11px] font-bold text-on-violet">{t.setup.recommended}</span>
            </span>
            <span className="block text-sm leading-snug text-muted">{t.setup.mixHint}</span>
          </span>
        </button>
        <button type="button" role="radio" aria-checked={isGenerations} onClick={selectGenerations} className={card(isGenerations)}>
          <span aria-hidden className="relative h-[52px] w-[52px] shrink-0">
            <Token avatar={{ shape: "arch", color: "peach" }} size={36} className="absolute top-0 left-0" />
            <Token avatar={{ shape: "round", color: "mint" }} size={24} className="absolute right-0 bottom-0" />
          </span>
          <span className="min-w-0">
            <span className="block font-display text-xl font-extrabold tracking-[-0.02em]">{t.setup.generations}</span>
            <span className="block text-sm leading-snug text-muted">{t.setup.generationsHint}</span>
          </span>
        </button>
        <p className="mt-2 px-2 text-sm font-bold">{t.setup.singleGame}</p>
        {games.map((g) => (
          <button key={g.id} type="button" role="radio" aria-checked={settings.mode === g.id} onClick={() => selectGame(g.id)} className={card(settings.mode === g.id).replace("gap-4", "gap-3").replace("p-4", "p-3")}>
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

      <h2 className="mt-6 mb-2 text-sm font-bold">{t.setup.duration}</h2>
      <Segmented
        label={t.setup.duration}
        value={settings.format}
        options={(Object.keys(FORMAT_LABEL) as PartyFormat[]).map((f) => ({ value: f, label: FORMAT_LABEL[f] }))}
        onChange={(format) => onChange({ ...settings, format })}
      />
      <p className="mt-2 px-2 text-sm text-muted">
        {rounds === null ? t.setup.noLimit : t.setup.roundsEstimate(rounds)}
      </p>

      <h2 className="mt-5 mb-2 text-sm font-bold">{t.setup.scoring}</h2>
      <Segmented
        label={t.setup.scoring}
        value={participation}
        options={[
          { value: "solo", label: t.setup.participations.solo },
          { value: "teams", label: t.setup.participations.teams },
          { value: "coop", label: t.setup.participations.coop },
        ]}
        onChange={(v) => onChange({ ...settings, participation: v })}
      />
      {participation === "coop" && <p className="mt-2 px-2 text-sm text-muted">{t.setup.coopHint}</p>}
      {participation === "teams" && playerCount < MIN_TEAM_PLAYERS && (
        <p className="mt-2 px-2 text-sm font-semibold">{t.setup.teamsMin(MIN_TEAM_PLAYERS)}</p>
      )}
      {teams.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2" aria-label={t.setup.teams}>
          {teams.map((team) => (
            <li key={team.id} className="flex items-center gap-3 rounded-[20px] bg-surface p-3 shadow-soft">
              <span aria-hidden className={`${tokenColorClass(GAME_TOKEN_COLOR[team.color])} size-4 shrink-0 rotate-45 rounded-[4px]`} />
              <span className="font-display font-extrabold">{team.name}</span>
              <span className="min-w-0 flex-1 truncate text-right text-sm text-muted">{team.memberIds.map((id) => players.find((p) => p.id === id)?.name).join(", ")}</span>
            </li>
          ))}
          <li className="px-2 text-xs text-muted">{t.setup.teamsBalanced}</li>
        </ul>
      )}

      {/* Réglages facultatifs, repliés par défaut pour garder un lancement rapide. */}
      <div className="mt-6 rounded-[24px] bg-surface shadow-soft">
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-controls="more-settings"
          onClick={() => setMoreOpen((o) => !o)}
          className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left"
        >
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-sm font-bold">{t.setup.more}</span>
            <span className="block truncate text-sm text-muted">{summary}</span>
          </span>
          <Icon name="arrowRight" className={`text-muted transition-transform ${moreOpen ? "rotate-90" : ""}`} />
        </button>
        {moreOpen && (
          <div id="more-settings" className="border-t border-edge px-4 pt-4 pb-5">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-bold">{t.setup.themes}</h3>
              <button type="button" onClick={() => onChange({ ...settings, categories: [] })} className="min-h-11 px-1 text-sm font-bold text-violet">
                {t.setup.allThemes}
              </button>
            </div>
            <p className="text-xs text-muted">{t.setup.themesHint}</p>
            <ul className="mt-3 grid grid-cols-2 gap-2" aria-label={t.setup.themes}>
              {AVAILABLE_THEMES.map((id) => {
                const c = CATEGORIES[id];
                const on = themes.includes(id);
                return (
                  <li key={id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleTheme(id)}
                      className={`press flex min-h-12 w-full items-center gap-2.5 rounded-[18px] border-2 p-2 text-left text-sm font-bold ${on ? "border-violet bg-violet/10" : "border-transparent bg-table"}`}
                    >
                      <Token avatar={{ shape: c.shape, color: c.color }} size={26} />
                      <span className="min-w-0 flex-1 leading-tight">{c.label}</span>
                      {on && <Icon name="check" size={16} strokeWidth={3} className="text-violet" />}
                    </button>
                  </li>
                );
              })}
            </ul>

            <h3 className="mt-5 mb-2 text-sm font-bold">{t.setup.references}</h3>
            <Segmented
              label={t.setup.references}
              value={generation}
              options={(Object.keys(GENERATION_LABEL) as GenerationStrategy[]).map((g) => ({ value: g, label: GENERATION_LABEL[g].label }))}
              onChange={(g) => onChange({ ...settings, generation: g, preset: g === "crossed" ? settings.preset : undefined })}
            />
            <p className="mt-2 px-1 text-sm text-muted">
              {GENERATION_LABEL[generation].hint}
              {!knownAges && generation !== "universal" && t.setup.agesNeeded}
            </p>

            {usesTimer && (
              <>
                <h3 className="mt-5 mb-2 text-sm font-bold">{t.setup.quizTimer}</h3>
                <Segmented
                  label={t.setup.quizTimer}
                  value={settings.timerSeconds === null ? "off" : String(settings.timerSeconds)}
                  options={[
                    { value: "off", label: t.setup.timerOff },
                    { value: "20", label: t.setup.seconds(20) },
                    { value: "30", label: t.setup.seconds(30) },
                  ]}
                  onChange={(v) => onChange({ ...settings, timerSeconds: v === "off" ? null : Number(v) })}
                />
              </>
            )}
          </div>
        )}
      </div>

      <SaveTable players={players} settings={settings} />

      <div className="mt-6 rounded-[22px] bg-table p-4 text-sm leading-relaxed">
        <strong className="font-bold">{t.setup.onePhoneTitle}</strong>
        {t.setup.onePhoneText}
      </div>
    </div>
  );
}

/** Enregistrer joueurs et réglages comme « tablée favorite », sur cet appareil. */
function SaveTable({ players, settings }: { players: Player[]; settings: PartySettings }) {
  const inputId = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  function submit(e: FormEvent) {
    e.preventDefault();
    const result = saveTable(name, players, settings);
    if (!result) return setMessage(t.setup.tableNameMissing);
    setMessage(t.setup.tableSaved(name.trim()));
    setOpen(false);
    setName("");
  }

  return (
    <div className="mt-4">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="press flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-edge px-4 text-sm font-bold">
          <Icon name="star" size={16} /> {t.setup.saveTable}
        </button>
      ) : (
        <form onSubmit={submit} className="flex gap-2">
          <label htmlFor={inputId} className="sr-only">
            {t.setup.tableName}
          </label>
          <input
            id={inputId}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={MAX_TABLE_NAME}
            placeholder={t.setup.tablePlaceholder}
            autoFocus
            className="min-h-12 min-w-0 flex-1 rounded-full border-2 border-edge bg-surface px-4 text-base font-semibold text-ink placeholder:text-muted focus:border-violet focus:outline-none"
          />
          <Button type="submit" size="md">
            {t.setup.save}
          </Button>
        </form>
      )}
      <p role="status" className="mt-2 min-h-5 px-2 text-sm font-semibold">
        {message}
      </p>
    </div>
  );
}
