import type { Metadata } from "next";
import { LocalParty } from "@/features/local-party/LocalParty";

export const metadata: Metadata = { title: "Nouvelle partie" };

export default function PlayPage() {
  return <LocalParty />;
}
