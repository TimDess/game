import { t } from "@/i18n";
import type { Metadata } from "next";
import { SettingsPanel } from "./SettingsPanel";

export const metadata: Metadata = { title: t.settings.title };

export default function SettingsPage() {
  return (
    <>
      <h1 className="font-display text-[38px] leading-[1.02] font-extrabold tracking-[-0.035em]">{t.settings.title}</h1>
      <p className="mt-2 text-[15px] text-muted">{t.settings.intro}</p>
      <SettingsPanel />
    </>
  );
}
