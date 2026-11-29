"use client";

import Link from "next/link";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { updatePassword, type Result } from "./api";
import { useAccount } from "./store";

/** Choix d'un nouveau mot de passe, après ouverture du lien reçu par email (session de récupération). */
export function NewPasswordForm() {
  const account = useAccount();
  const id = useId();
  const [password, setPassword] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setResult(await updatePassword(password));
  }
  if (account.status !== "signed-in") {
    return (
      <p className="mt-4 text-[15px] text-muted">
        {account.status === "loading" ? t.account.loading : t.account.newPasswordNoSession}{" "}
        <Link href="/compte" className="font-bold text-violet underline underline-offset-4">
          {t.account.title}
        </Link>
      </p>
    );
  }
  return (
    <form onSubmit={submit} className="mt-4" noValidate>
      <p className="text-[15px] text-muted">{t.account.newPasswordIntro}</p>
      <label htmlFor={id} className="mt-4 block px-1 text-sm font-bold">
        {t.account.password}
      </label>
      <input
        id={id}
        type="password"
        autoComplete="new-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        className="mt-1.5 min-h-13 w-full rounded-[18px] border-2 border-edge bg-surface px-4 text-base font-semibold text-ink focus:border-violet focus:outline-none"
      />
      <p className="mt-1 px-1 text-xs text-muted">{t.account.passwordHint}</p>
      <Button type="submit" className="mt-5 w-full">
        {t.account.newPasswordSave}
      </Button>
      <p role="status" className="mt-2 min-h-5 px-1 text-sm font-semibold">
        {result ? (result.ok ? result.message : result.error) : null}
      </p>
    </form>
  );
}
