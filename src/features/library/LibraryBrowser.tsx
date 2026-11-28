"use client";

import { AdminContent, importPack, useIsAdmin } from "./AdminContent";
import { t } from "@/i18n";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Pill } from "@/components/ui/Pill";
import { Token } from "@/components/ui/Token";
import { CATEGORIES, type CategoryId } from "@/content/categories";
import { DIFFICULTY_LABELS, type DifficultyLevel } from "@/content/select";
import type { GameId } from "@/engine/core/types";
import { GAME_LIST } from "@/games/registry";
import { allContentViews, checkImport, type ImportCheck } from "./contentView";

const FLAG_KEY = "gb.flaggedContent.v1";
const ALL = allContentViews();

function loadFlags(): string[] {
  try {
    const raw = localStorage.getItem(FLAG_KEY);
    const data = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(data) ? data.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Relecture de la bibliothèque : filtres, signalements (stockés sur l'appareil) et vérification d'import. */
export function LibraryBrowser() {
  const [game, setGame] = useState<GameId>("quiz");
  const [level, setLevel] = useState<DifficultyLevel | null>(null);
  const [category, setCategory] = useState<string>("");
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [flags, setFlags] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [adminRefresh, setAdminRefresh] = useState(0);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFlags(loadFlags());
  }, []);

  const toggleFlag = (id: string) => {
    const next = flags.includes(id) ? flags.filter((f) => f !== id) : [...flags, id];
    setFlags(next);
    try {
      localStorage.setItem(FLAG_KEY, JSON.stringify(next));
    } catch {
      /* stockage indisponible : le signalement vaut pour la session */
    }
  };

  const items = useMemo(
    () =>
      ALL.filter(
        (v) =>
          v.game === game &&
          (level === null || v.difficulty === level) &&
          (!category || v.category === category) &&
          (!onlyFlagged || flags.includes(v.id)),
      ),
    [game, level, category, onlyFlagged, flags],
  );
  const categories = Array.from(new Set(ALL.filter((v) => v.game === game).map((v) => v.category)));

  async function copyFlags() {
    const lines = ALL.filter((v) => flags.includes(v.id)).map((v) => `- ${v.id} : ${v.title}`);
    try {
      await navigator.clipboard.writeText(`${t.library.copyHeader(lines.length)}\n${lines.join("\n")}`);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-6">
      <div className="flex items-center justify-between gap-3 rounded-[22px] bg-surface p-4 shadow-soft">
        <p className="text-sm leading-snug">
          <strong>{t.library.total(ALL.length)}</strong>
          {t.library.inReview}
          <br />
          <span className="text-muted">{t.library.flaggedCount(flags.length)}</span>
        </p>
        <Button size="md" variant="secondary" disabled={flags.length === 0} onClick={copyFlags}>
          {copied ? t.library.copied : t.library.copy}
        </Button>
      </div>

      <div role="group" aria-label={t.library.game} className="-mx-5 mt-5 flex gap-2 overflow-x-auto px-5 pb-1">
        {GAME_LIST.map((g) => (
          <Pill key={g.id} selected={game === g.id} onClick={() => { setGame(g.id); setCategory(""); }} className="shrink-0">
            {g.meta.name} · {ALL.filter((v) => v.game === g.id).length}
          </Pill>
        ))}
      </div>

      <div role="group" aria-label={t.library.level} className="mt-3 flex flex-wrap gap-2">
        <Pill selected={level === null} onClick={() => setLevel(null)}>
          {t.library.allLevels}
        </Pill>
        {([1, 2, 3, 4, 5] as DifficultyLevel[]).map((l) => (
          <Pill key={l} selected={level === l} onClick={() => setLevel(l)} aria-label={t.library.levelPill(l, DIFFICULTY_LABELS[l].label)}>
            {l}
          </Pill>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor="lib-category">
          {t.library.theme}
        </label>
        <select id="lib-category" value={category} onChange={(e) => setCategory(e.target.value)} className="min-h-11 rounded-full bg-table px-4 text-sm font-semibold text-ink">
          <option value="">{t.library.allThemes}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {CATEGORIES[c as CategoryId]?.label ?? c}
            </option>
          ))}
        </select>
        <Pill selected={onlyFlagged} onClick={() => setOnlyFlagged((o) => !o)}>
          {t.library.onlyFlagged}
        </Pill>
      </div>

      <p className="mt-4 text-sm font-bold" aria-live="polite">
        {t.library.count(items.length)}
      </p>
      <ul className="mt-2 flex flex-col gap-2.5">
        {items.map((v) => {
          const c = CATEGORIES[v.category as CategoryId];
          const flagged = flags.includes(v.id);
          return (
            <li key={v.id} className={`rounded-[22px] bg-surface p-4 shadow-soft ${flagged ? "ring-2 ring-apricot" : ""}`}>
              <div className="flex items-center gap-2 text-xs font-bold text-muted">
                {c && <Token avatar={{ shape: c.shape, color: c.color }} size={18} />}
                <span>{c?.label ?? v.category}</span>
                <span>· {t.library.levelShort(v.difficulty)}</span>
                <span>· {t.library.fromAge(v.minAge)}</span>
                {v.decades.length > 0 && <span>· {v.decades.map((d) => d.replace("s", "")).join(", ")}</span>}
              </div>
              <p className="mt-2 font-display text-[17px] leading-snug font-bold">{v.title}</p>
              {v.game !== "fais-le-deviner" && v.game !== "la-majorite" && (
                <p className="mt-1 text-[15px]">
                  <span className="text-muted">{t.library.answer}</span>
                  <strong>{v.answer}</strong>
                </p>
              )}
              {v.details.length > 0 && <p className="mt-1 text-sm text-muted">{v.details.join(" · ")}</p>}
              {v.explanation && <p className="mt-1 text-sm text-muted">{v.explanation}</p>}
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                {v.sourceUrl ? (
                  <a href={v.sourceUrl} target="_blank" rel="noreferrer noopener" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted underline underline-offset-4">
                    {v.sourceLabel ?? t.common.source} <Icon name="external" size={14} />
                  </a>
                ) : (
                  <span className="text-xs text-muted">{t.library.noSource}</span>
                )}
                <button
                  type="button"
                  aria-pressed={flagged}
                  onClick={() => toggleFlag(v.id)}
                  className={`press min-h-11 rounded-full px-4 text-sm font-bold ${flagged ? "bg-apricot text-piece-ink" : "bg-table text-ink"}`}
                >
                  {flagged ? t.library.flagged : t.library.flag}
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <ImportChecker onImported={() => setAdminRefresh((n) => n + 1)} />
      <AdminContent refreshKey={adminRefresh} />
    </div>
  );
}

function ImportChecker({ onImported }: { onImported: () => void }) {
  const [raw, setRaw] = useState("");
  const [result, setResult] = useState<ImportCheck | null>(null);
  const isAdmin = useIsAdmin();
  const [importing, setImporting] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  async function sendToDb() {
    setImporting(true);
    const r = await importPack(raw);
    setImporting(false);
    setImportMessage(r.ok ? t.admin.imported(r.count) : r.errors.join(" · "));
    if (r.ok) onImported();
  }
  return (
    <section className="mt-8 rounded-[24px] bg-surface p-4 shadow-soft" aria-labelledby="import-title">
      <h2 id="import-title" className="font-display text-xl font-extrabold">
        {t.library.importTitle}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {t.library.importIntro}
      </p>
      <label htmlFor="import-json" className="sr-only">
        {t.library.importLabel}
      </label>
      <textarea
        id="import-json"
        value={raw}
        onChange={(e) => setRaw(e.target.value)}
        rows={6}
        spellCheck={false}
        placeholder='{ "id": "mon-pack", "title": "…", "version": 1, "status": "draft", "items": [ … ] }'
        className="mt-3 w-full rounded-[18px] border-2 border-edge bg-bg p-3 font-mono text-xs text-ink focus:border-violet focus:outline-none"
      />
      <Button size="md" className="mt-2" disabled={!raw.trim()} onClick={() => setResult(checkImport(raw))}>
        {t.library.importCheck}
      </Button>
      {result && (
        <div role="status" className="mt-3 rounded-[18px] bg-table p-3 text-sm">
          {result.ok ? (
            <p>
              <strong>{t.library.importValid}</strong> {t.library.importCount(result.count, result.game)}
              {result.duplicates.length > 0 && t.library.importDuplicates(result.duplicates)}
            </p>
          ) : (
            <ul className="list-disc pl-5">
              {result.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {result?.ok && isAdmin && (
        <Button size="md" variant="secondary" className="mt-2" disabled={importing} onClick={() => void sendToDb()}>
          {importing ? t.admin.importing : t.admin.importToDb}
        </Button>
      )}
      {importMessage && (
        <p role="status" className="mt-2 text-sm font-semibold">
          {importMessage}
        </p>
      )}
    </section>
  );
}
