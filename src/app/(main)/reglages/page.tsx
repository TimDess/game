import type { Metadata } from "next";
import { SettingsPanel } from "./SettingsPanel";

export const metadata: Metadata = { title: "Réglages" };

export default function SettingsPage() {
  return (
    <>
      <h1 className="font-display text-[38px] leading-[1.02] font-extrabold tracking-[-0.035em]">Réglages</h1>
      <p className="mt-2 text-[15px] text-muted">Ces réglages restent sur cet appareil. Aucun compte n&apos;est nécessaire.</p>
      <SettingsPanel />
    </>
  );
}
