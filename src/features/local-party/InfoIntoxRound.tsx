"use client";

import { t } from "@/i18n";
import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Token } from "@/components/ui/Token";
import type { PlayerId } from "@/engine/core/types";
import type { TableAction, TableState } from "@/engine/mechanics/answer/table";

interface Props {
  state: TableState;
  onAction: (action: TableAction) => void;
}

/** Info ou intox : le téléphone reste au centre, un animateur lit et valide. */
export function InfoIntoxRound({ state, onAction }: Props) {
  const item = state.items[state.index];
  const label = t.infoIntox.statementOf(state.index + 1, state.items.length);

  if (state.phase === "statement") {
    return (
      <section className="flex flex-1 flex-col" aria-labelledby="statement">
        <p className="text-sm font-bold text-muted">{label}</p>
        <div className="anim-fade-up mt-3 rounded-[28px] bg-surface p-6 shadow-soft">
          <h1 id="statement" className="font-display text-[30px] leading-[1.12] font-extrabold tracking-[-0.025em]">
            {item.statement}
          </h1>
        </div>
        <div className="mt-4 rounded-[22px] bg-table p-4 text-[15px] leading-relaxed">
          <p className="font-bold">{t.infoIntox.readAloud}</p>
          <p className="mt-1">{t.infoIntox.voteTogether}</p>
          <ul className="mt-3 flex gap-2">
            <li className="flex flex-1 items-center justify-center gap-2 rounded-[18px] bg-sage px-3 py-2.5 text-piece-ink">
              <Icon name="arrowRight" size={20} strokeWidth={2.8} className="-rotate-90" />
              <span className="leading-tight">
                <strong className="block font-display text-lg">{t.infoIntox.info}</strong>
                <span className="text-xs font-semibold">{t.infoIntox.thumbUp}</span>
              </span>
            </li>
            <li className="flex flex-1 items-center justify-center gap-2 rounded-[18px] bg-rose px-3 py-2.5 text-piece-ink">
              <Icon name="arrowRight" size={20} strokeWidth={2.8} className="rotate-90" />
              <span className="leading-tight">
                <strong className="block font-display text-lg">{t.infoIntox.intox}</strong>
                <span className="text-xs font-semibold">{t.infoIntox.thumbDown}</span>
              </span>
            </li>
          </ul>
        </div>
        <div className="mt-auto pt-6">
          <Button className="w-full" onClick={() => onAction({ type: "reveal" })} autoFocus>
            {t.infoIntox.reveal}
          </Button>
        </div>
      </section>
    );
  }

  return <Reveal key={state.index} state={state} onAction={onAction} label={label} />;
}

function Reveal({ state, onAction, label }: Props & { label: string }) {
  const item = state.items[state.index];
  const [selected, setSelected] = useState<Set<PlayerId>>(new Set());
  const toggle = (id: PlayerId) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const all = selected.size === state.players.length;

  return (
    <section className="flex flex-1 flex-col" aria-labelledby="verdict">
      <p className="text-sm font-bold text-muted">{label}</p>
      <p className="mt-2 text-[15px] leading-snug text-muted">« {item.statement} »</p>
      <motion.div
        initial={{ rotateY: 90, opacity: 0 }}
        animate={{ rotateY: 0, opacity: 1 }}
        transition={{ type: "spring", bounce: 0.4, duration: 0.7 }}
        className={`mt-3 rounded-[28px] p-5 text-piece-ink shadow-piece ${item.isTrue ? "bg-sage" : "bg-rose"}`}
      >
        <h1 id="verdict" className="font-display text-5xl font-black tracking-[-0.03em]">
          {item.isTrue ? t.infoIntox.infoVerdict : t.infoIntox.intoxVerdict}
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed">{item.explanation.replace(/^(Info|Intox) ! /, "")}</p>
        {item.sourceUrl && (
          <a href={item.sourceUrl} target="_blank" rel="noreferrer noopener" className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold underline underline-offset-4">
            {t.common.sourcePrefix(item.sourceLabel)} <Icon name="external" size={14} />
          </a>
        )}
      </motion.div>

      <div className="mt-5 flex items-center justify-between">
        <h2 className="text-sm font-bold">{t.infoIntox.whoWasRight}</h2>
        <button type="button" onClick={() => setSelected(all ? new Set() : new Set(state.players.map((p) => p.id)))} className="min-h-11 px-2 text-sm font-bold text-violet">
          {all ? t.infoIntox.nobody : t.infoIntox.everybody}
        </button>
      </div>
      <ul className="mt-1 flex flex-wrap gap-2" aria-label={t.infoIntox.rightPlayers}>
        {state.players.map((p) => {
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
        <Button className="w-full" onClick={() => onAction({ type: "validate", correctPlayerIds: Array.from(selected) })}>
          {selected.size === 0 ? t.infoIntox.nobodyRight : t.infoIntox.validate(selected.size)}
        </Button>
      </div>
    </section>
  );
}
