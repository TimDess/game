import { t } from "@/i18n";
import { LinkButton } from "@/components/ui/Button";
import { Token } from "@/components/ui/Token";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <Token avatar={{ shape: "arch", color: "rose" }} size={80} drop />
      <h1 className="mt-6 font-display text-4xl font-black tracking-[-0.03em]">{t.notFound.title}</h1>
      <p className="mt-2 text-muted">{t.notFound.text}</p>
      <LinkButton href="/" className="mt-8">
        {t.notFound.back}
      </LinkButton>
    </main>
  );
}
