import { t } from "@/i18n";
import type { Metadata } from "next";
import { LocalParty } from "@/features/local-party/LocalParty";

export const metadata: Metadata = { title: t.setup.pageTitle };

export default function PlayPage() {
  return <LocalParty />;
}
