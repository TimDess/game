"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { t } from "@/i18n";
import { useAccount } from "./store";

/** Accès au compte depuis les réglages. Masqué si les comptes ne sont pas configurés. */
export function AccountCard() {
  const account = useAccount();
  if (account.status === "disabled") return null;
  const hint =
    account.status === "signed-in" ? t.account.settingsCardSignedIn(account.profile?.display_name ?? account.email ?? "") : t.account.settingsCardSignedOut;
  return (
    <Link href="/compte" className="press flex items-center gap-3 rounded-[22px] bg-violet p-4 text-on-violet shadow-cta">
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block font-display text-lg font-extrabold">{t.account.settingsCardTitle}</span>
        <span className="block text-sm opacity-90">{hint}</span>
      </span>
      <Icon name="arrowRight" />
    </Link>
  );
}
