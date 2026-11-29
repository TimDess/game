import type { Metadata } from "next";
import { MultiplayerApp } from "@/features/multiplayer/MultiplayerApp";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.multi.title };

export default function RoomPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col overflow-x-clip px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      <MultiplayerApp />
    </div>
  );
}
