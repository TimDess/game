import Link from "next/link";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { LinkButton } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Logo } from "@/components/ui/Logo";
import { Token } from "@/components/ui/Token";
import { APP } from "@/config/app";
import type { Avatar } from "@/engine/core/types";
import { getGame } from "@/games/registry";

const PAWNS: { avatar: Avatar; left: string; top: string; delay: number }[] = [
  { avatar: { shape: "round", color: "apricot" }, left: "8%", top: "16%", delay: 0.05 },
  { avatar: { shape: "square", color: "sage" }, left: "34%", top: "2%", delay: 0.15 },
  { avatar: { shape: "arch", color: "rose" }, left: "60%", top: "6%", delay: 0.25 },
  { avatar: { shape: "round", color: "sky" }, left: "80%", top: "26%", delay: 0.35 },
  { avatar: { shape: "tile", color: "butter" }, left: "16%", top: "72%", delay: 0.45 },
  { avatar: { shape: "round", color: "lilac" }, left: "68%", top: "76%", delay: 0.55 },
];

const COMING = ["Le mode Mix", "Générations", "Conversation", "Chacun son téléphone"];

export default function HomePage() {
  const quiz = getGame("quiz");
  return (
    <>
      <header className="flex items-center justify-between">
        <Logo size={27} />
        <ThemeToggle />
      </header>

      <section className="anim-fade-up mt-7">
        <p className="text-[15px] font-semibold text-muted">Bonsoir,</p>
        <h1 className="mt-0.5 font-display text-[40px] leading-[1.02] font-extrabold tracking-[-0.035em]">
          qui est autour
          <br />
          <span className="text-violet">de la table</span> ?
        </h1>
      </section>

      <section aria-label="Lancer une partie" className="relative mt-5 h-60">
        <div aria-hidden className="absolute inset-x-4 top-11 h-40 rounded-[50%] bg-table" />
        {PAWNS.map((p, i) => (
          <span key={i} aria-hidden className="absolute" style={{ left: p.left, top: p.top }}>
            <Token avatar={p.avatar} size={44} drop delay={p.delay} />
          </span>
        ))}
        <div className="absolute inset-x-0 top-[6.25rem] flex justify-center">
          <LinkButton href="/jouer" className="px-8">
            Jouer <Icon name="arrowRight" />
          </LinkButton>
        </div>
      </section>

      <p className="text-center text-[15px] leading-snug text-muted">{APP.tagline}</p>

      <section className="anim-fade-up mt-7" aria-labelledby="available-title" style={{ animationDelay: "0.3s" }}>
        <h2 id="available-title" className="mb-2 text-sm font-bold">
          Disponible maintenant
        </h2>
        <Link href="/jouer" className="press flex items-center gap-3 rounded-[22px] bg-surface p-3.5 shadow-soft">
          <Token avatar={{ shape: quiz.meta.shape, color: "lilac" }} size={42} />
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block font-display text-lg font-extrabold">{quiz.meta.name}</span>
            <span className="block text-sm text-muted">Un seul téléphone · 2 à 8 joueurs</span>
          </span>
          <Icon name="arrowRight" className="text-muted" />
        </Link>
      </section>

      <section className="mt-6" aria-labelledby="coming-title">
        <h2 id="coming-title" className="mb-2 text-sm font-bold">
          Bientôt dans la boîte
        </h2>
        <ul className="flex flex-wrap gap-2">
          {COMING.map((label) => (
            <li key={label} className="rounded-full border-2 border-dashed border-edge px-3.5 py-2 text-sm font-semibold text-muted">
              {label}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
