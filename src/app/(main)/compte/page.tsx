import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { AccountPanel } from "@/features/account/AccountPanel";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.account.title };

export default function AccountPage() {
  return (
    <>
      <Link href="/reglages" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted">
        <Icon name="arrowLeft" size={16} /> {t.settings.title}
      </Link>
      <h1 className="mt-1 font-display text-[38px] leading-[1.02] font-extrabold tracking-[-0.035em]">{t.account.title}</h1>
      <AccountPanel />
    </>
  );
}
