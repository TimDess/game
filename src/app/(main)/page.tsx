import { isSupabaseConfigured } from "@/lib/supabase/config";
import { t } from "@/i18n";
import Link from "next/link";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { LinkButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { Token } from "@/components/ui/Token";
import { APP } from "@/config/app";
import type { Avatar } from "@/engine/core/types";
import { GAME_LIST } from "@/games/registry";
import { GAME_TOKEN_COLOR } from "@/games/colors";

const PAWNS: { avatar: Avatar; left: string; top: string; delay: number }[] = [
  { avatar: { shape: "round", color: "apricot" }, left: "8%", top: "16%", delay: 0.05 },
  { avatar: { shape: "square", color: "sage" }, left: "34%", top: "2%", delay: 0.15 },
  { avatar: { shape: "arch", color: "rose" }, left: "60%", top: "6%", delay: 0.25 },
  { avatar: { shape: "round", color: "sky" }, left: "80%", top: "26%", delay: 0.35 },
  { avatar: { shape: "tile", color: "butter" }, left: "16%", top: "72%", delay: 0.45 },
  { avatar: { shape: "round", color: "lilac" }, left: "68%", top: "76%", delay: 0.55 },
];


/** Le jeu sur plusieurs téléphones demande Supabase (ou le mode de test des salons en mémoire). */
const MULTIPLAYER_AVAILABLE = isSupabaseConfigured || process.env.NEXT_PUBLIC_MULTIPLAYER_TEST === "1";

export default function HomePage() {
  return (
    <>
      <header className="flex items-center justify-between">
        <Logo size={27} />
        <ThemeToggle />
      </header>

      <section className="anim-fade-up mt-7">
        <p className="text-[15px] font-semibold text-muted">{t.home.greeting}</p>
        <h1 className="mt-0.5 font-display text-[40px] leading-[1.02] font-extrabold tracking-[-0.035em]">
          {t.home.titleLine1}
          <br />
          <span className="text-violet">{t.home.titleHighlight}</span>
          {t.home.titleEnd}
        </h1>
      </section>

      <section aria-label={t.home.launch} className="relative mt-5 h-60">
        <div aria-hidden className="absolute inset-x-4 top-11 h-40 rounded-[50%] bg-table" />
        {PAWNS.map((p, i) => (
          <span key={i} aria-hidden className="absolute" style={{ left: p.left, top: p.top }}>
            <Token avatar={p.avatar} size={44} drop delay={p.delay} />
          </span>
        ))}
        <div className="absolute inset-x-0 top-[6.25rem] flex justify-center">
          <LinkButton href="/jouer" className="px-8">
            {t.home.play} <Icon name="arrowRight" />
          </LinkButton>
        </div>
      </section>

      <p className="text-center text-[15px] leading-snug text-muted">{APP.tagline}</p>

      <section className="anim-fade-up mt-7" aria-labelledby="available-title" style={{ animationDelay: "0.3s" }}>
        <h2 id="available-title" className="mb-2 text-sm font-bold">
          {t.home.available}
        </h2>
        <Link href="/jouer" className="press flex items-center gap-3 rounded-[22px] bg-violet p-3.5 text-on-violet shadow-cta">
          <span aria-hidden className="relative h-[42px] w-[42px] shrink-0">
            <Token avatar={{ shape: "round", color: "lilac" }} size={28} className="absolute top-0 left-0" />
            <Token avatar={{ shape: "tile", color: "butter" }} size={22} className="absolute right-0 bottom-0" />
          </span>
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block font-display text-lg font-extrabold">{t.home.mixTitle}</span>
            <span className="block text-sm opacity-90">{t.home.mixHint}</span>
          </span>
          <Icon name="arrowRight" />
        </Link>
        {MULTIPLAYER_AVAILABLE && (
          <Link href="/salon" className="press mt-2.5 flex items-center gap-3 rounded-[22px] bg-surface p-3.5 shadow-soft">
            <span aria-hidden className="relative h-[42px] w-[42px] shrink-0">
              <Token avatar={{ shape: "square", color: "mint" }} size={26} className="absolute top-0 left-0" />
              <Token avatar={{ shape: "round", color: "peach" }} size={22} className="absolute right-0 bottom-0" />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block font-display text-lg font-extrabold">{t.multi.homeCardTitle}</span>
              <span className="block text-sm text-muted">{t.multi.homeCardHint}</span>
            </span>
            <Icon name="arrowRight" />
          </Link>
        )}
        <ul className="mt-2.5 grid grid-cols-3 gap-2">
          {GAME_LIST.map((g) => (
            <li key={g.id}>
              <Link href="/jeux" className="press flex h-full flex-col items-center gap-2 rounded-[20px] bg-surface px-2 py-3 text-center shadow-soft">
                <Token avatar={{ shape: g.meta.shape, color: GAME_TOKEN_COLOR[g.meta.color] }} size={34} />
                <span className="text-[13px] leading-tight font-bold">{g.meta.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6" aria-labelledby="coming-title">
        <h2 id="coming-title" className="mb-2 text-sm font-bold">
          {t.home.coming}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {t.home.comingItems.filter((label) => !MULTIPLAYER_AVAILABLE || !t.home.multiplayerItems.includes(label)).map((label) => (
            <li key={label} className="rounded-full border-2 border-dashed border-edge px-3.5 py-2 text-sm font-semibold text-muted">
              {label}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
