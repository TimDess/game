import type { Metadata } from "next";
import { LinkButton } from "@/components/ui/Button";
import { Token } from "@/components/ui/Token";
import { GAME_TOKEN_COLOR } from "@/games/colors";
import { GAME_LIST } from "@/games/registry";

export const metadata: Metadata = { title: "Jeux" };

const SUPPORT_LABEL = { shared: "Un seul téléphone", local: "Chacun son téléphone", remote: "À distance" } as const;

export default function GamesPage() {
  return (
    <>
      <h1 className="font-display text-[38px] leading-[1.02] font-extrabold tracking-[-0.035em]">La ludothèque</h1>
      <p className="mt-2 text-[15px] text-muted">Les jeux réellement jouables aujourd&apos;hui, seuls ou mélangés dans le mode Mix. D&apos;autres arrivent à chaque version.</p>

      <ul className="mt-6 flex flex-col gap-4">
        {GAME_LIST.map((game) => {
          const supports = (Object.keys(game.capabilities.supports) as (keyof typeof SUPPORT_LABEL)[]).filter((k) => game.capabilities.supports[k]);
          return (
            <li key={game.id} className="overflow-hidden rounded-[26px] bg-surface shadow-soft">
              <div aria-hidden className="flex h-28 items-center justify-center bg-table">
                <Token avatar={{ shape: game.meta.shape, color: GAME_TOKEN_COLOR[game.meta.color] }} size={60} />
              </div>
              <div className="p-5">
                <h2 className="font-display text-2xl font-extrabold tracking-[-0.02em]">{game.meta.name}</h2>
                <p className="mt-1 text-[15px] leading-snug">{game.meta.oneLineRule}</p>
                <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Caractéristiques">
                  <li className="rounded-full bg-table px-3 py-1 text-xs font-bold">
                    {game.capabilities.players.min} à {supports.includes("shared") ? 8 : game.capabilities.players.max} joueurs
                  </li>
                  <li className="rounded-full bg-table px-3 py-1 text-xs font-bold">~{game.meta.durationMinutes} min</li>
                  {supports.map((s) => (
                    <li key={s} className="rounded-full bg-table px-3 py-1 text-xs font-bold">
                      {SUPPORT_LABEL[s]}
                    </li>
                  ))}
                  {game.capabilities.offline && <li className="rounded-full bg-table px-3 py-1 text-xs font-bold">Sans Internet</li>}
                </ul>
                <LinkButton href="/jouer" size="md" className="mt-4 w-full">
                  Jouer à {game.meta.name}
                </LinkButton>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
