import type { Metadata } from "next";
import { RealtimeLab } from "@/features/lab/RealtimeLab";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.lab.title, robots: { index: false, follow: false } };

export default function RealtimeLabPage() {
  return (
    <>
      <h1 className="font-display text-[34px] leading-[1.04] font-extrabold tracking-[-0.035em]">{t.lab.title}</h1>
      <p className="mt-2 text-[15px] text-muted">{t.lab.intro}</p>
      <RealtimeLab />
    </>
  );
}
