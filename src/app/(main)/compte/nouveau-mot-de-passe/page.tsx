import type { Metadata } from "next";
import { NewPasswordForm } from "@/features/account/NewPasswordForm";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.account.newPasswordTitle };

export default function NewPasswordPage() {
  return (
    <>
      <h1 className="font-display text-[38px] leading-[1.02] font-extrabold tracking-[-0.035em]">{t.account.newPasswordTitle}</h1>
      <NewPasswordForm />
    </>
  );
}
