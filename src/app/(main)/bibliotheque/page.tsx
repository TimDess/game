import { t } from "@/i18n";
import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/ui/Icon";
import { LibraryBrowser } from "@/features/library/LibraryBrowser";

export const metadata: Metadata = { title: t.library.title };

export default function LibraryPage() {
  return (
    <>
      <Link href="/reglages" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted">
        <Icon name="arrowLeft" size={16} /> {t.library.back}
      </Link>
      <h1 className="mt-1 font-display text-[38px] leading-[1.02] font-extrabold tracking-[-0.035em]">{t.library.title}</h1>
      <p className="mt-2 text-[15px] text-muted">
        {t.library.intro}
      </p>
      <p className="mt-2 rounded-2xl bg-table px-4 py-3 text-sm font-semibold">{t.library.spoiler}</p>
      <LibraryBrowser />
    </>
  );
}
