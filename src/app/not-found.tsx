import { LinkButton } from "@/components/ui/Button";
import { Token } from "@/components/ui/Token";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <Token avatar={{ shape: "arch", color: "rose" }} size={80} drop />
      <h1 className="mt-6 font-display text-4xl font-black tracking-[-0.03em]">Page introuvable</h1>
      <p className="mt-2 text-muted">Cette page n&apos;existe pas ou plus.</p>
      <LinkButton href="/" className="mt-8">
        Retour à l&apos;accueil
      </LinkButton>
    </main>
  );
}
