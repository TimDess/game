"use client";

import { t } from "@/i18n";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/Icon";

const ITEMS: { href: string; label: string; icon: IconName; primary?: boolean }[] = [
  { href: "/", label: t.nav.home, icon: "home" },
  { href: "/jeux", label: t.nav.games, icon: "grid" },
  { href: "/jouer", label: t.nav.play, icon: "play", primary: true },
  { href: "/reglages", label: t.nav.settings, icon: "settings" },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label={t.nav.label}
      className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <ul className="flex items-center justify-between gap-1 rounded-full bg-surface p-1.5 shadow-soft">
        {ITEMS.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`press flex min-h-12 items-center justify-center gap-1.5 rounded-full px-2 text-[13px] font-bold transition-colors ${
                  item.primary ? "bg-violet text-on-violet" : active ? "bg-ink text-bg" : "text-muted"
                }`}
              >
                <Icon name={item.icon} size={18} />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
