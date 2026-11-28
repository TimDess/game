import { BottomNav } from "@/components/layout/BottomNav";

/** Pages de navigation (hors partie) : barre de navigation en bas. */
export default function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-32">{children}</div>
      <BottomNav />
    </>
  );
}
