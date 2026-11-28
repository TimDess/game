"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/ui/Pill";
import { Token } from "@/components/ui/Token";
import { getGame } from "@/games/registry";
import type { GameId } from "@/engine/core/types";
import { t } from "@/i18n";
import { getBrowserClient } from "@/lib/supabase/browser";
import { deleteAccount, requestPasswordReset, signIn, signOut, signUp, updateDisplayName, type Result } from "./api";
import { useAccount } from "./store";
import { listHistory } from "./sync";
import { ACCOUNT_AGE_BANDS, type HistoryEntry } from "./types";

const inputClass =
  "min-h-13 w-full rounded-[18px] border-2 border-edge bg-surface px-4 text-base font-semibold text-ink placeholder:text-muted focus:border-violet focus:outline-none";

/** Message de retour d'un lien reçu par email (?confirme=1, ?lien=invalide…), lu après montage. */
function useLinkNotice(): string | null {
  const [notice, setNotice] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const confirmed = params.get("confirme");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (confirmed === "1") setNotice(t.account.confirmed);
    else if (confirmed === "autre-appareil") setNotice(t.account.confirmedOtherDevice);
    else if (params.get("lien") === "invalide") setNotice(t.account.linkError);
  }, []);
  return notice;
}

function Feedback({ result }: { result: Result | null }) {
  return (
    <p role="status" className={`mt-2 min-h-5 px-1 text-sm font-semibold ${result && !result.ok ? "text-ink" : "text-muted"}`}>
      {result ? (result.ok ? result.message : result.error) : null}
    </p>
  );
}

function Field({ label, hint, children, id }: { label: string; hint?: string; children: ReactNode; id: string }) {
  return (
    <div className="mt-3">
      <label htmlFor={id} className="block px-1 text-sm font-bold">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
      {hint && <p className="mt-1 px-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function AccountPanel() {
  const account = useAccount();
  const notice = useLinkNotice();

  if (account.status === "disabled") {
    return (
      <section className="mt-6 rounded-[24px] bg-surface p-5 shadow-soft">
        <h2 className="font-display text-xl font-extrabold">{t.account.disabledTitle}</h2>
        <p className="mt-1 text-[15px] text-muted">{t.account.disabledText}</p>
      </section>
    );
  }
  return (
    <div className="mt-6">
      {notice && <p className="mb-4 rounded-[18px] bg-mint px-4 py-3 text-sm font-semibold text-piece-ink">{notice}</p>}
      {account.status === "loading" && <p className="text-muted">{t.account.loading}</p>}
      {account.status === "signed-out" && <SignedOut />}
      {account.status === "signed-in" && <SignedIn userId={account.userId} email={account.email} name={account.profile?.display_name ?? ""} />}
    </div>
  );
}

/* ─── Non connecté : connexion, inscription, mot de passe oublié ─────────── */
function SignedOut() {
  const [mode, setMode] = useState<"signin" | "signup" | "reset">("signin");
  return (
    <>
      <p className="mb-4 rounded-[18px] bg-table px-4 py-3 text-sm">{t.account.noAccountNeeded}</p>
      {mode !== "reset" && (
        <Segmented
          label={t.account.tabs}
          value={mode}
          options={[
            { value: "signin", label: t.account.signInTab },
            { value: "signup", label: t.account.signUpTab },
          ]}
          onChange={setMode}
        />
      )}
      {mode === "signin" && <SignInForm onForgot={() => setMode("reset")} />}
      {mode === "signup" && <SignUpForm />}
      {mode === "reset" && <ResetForm onBack={() => setMode("signin")} />}
    </>
  );
}

function SignInForm({ onForgot }: { onForgot: () => void }) {
  const emailId = useId();
  const passwordId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(await signIn(email, password));
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="mt-2" noValidate>
      <Field id={emailId} label={t.account.email}>
        <input id={emailId} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </Field>
      <Field id={passwordId} label={t.account.password}>
        <input id={passwordId} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
      </Field>
      <Button type="submit" className="mt-5 w-full" disabled={busy}>
        {t.account.signIn}
      </Button>
      <Feedback result={result} />
      <button type="button" onClick={onForgot} className="min-h-11 w-full text-sm font-bold text-violet">
        {t.account.forgot}
      </button>
    </form>
  );
}

function SignUpForm() {
  const ids = { name: useId(), email: useId(), password: useId(), age: useId(), adult: useId() };
  const [form, setForm] = useState({ displayName: "", email: "", password: "", ageBand: "", adultOk: false });
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(await signUp(form));
    setBusy(false);
  }
  return (
    <form onSubmit={submit} className="mt-2" noValidate>
      <Field id={ids.name} label={t.account.displayName} hint={t.account.displayNameHint}>
        <input id={ids.name} autoComplete="nickname" maxLength={32} value={form.displayName} onChange={(e) => set({ displayName: e.target.value })} className={inputClass} />
      </Field>
      <Field id={ids.email} label={t.account.email}>
        <input id={ids.email} type="email" autoComplete="email" value={form.email} onChange={(e) => set({ email: e.target.value })} className={inputClass} />
      </Field>
      <Field id={ids.password} label={t.account.password} hint={t.account.passwordHint}>
        <input id={ids.password} type="password" autoComplete="new-password" value={form.password} onChange={(e) => set({ password: e.target.value })} className={inputClass} />
      </Field>
      <Field id={ids.age} label={t.account.ageBand}>
        <select id={ids.age} value={form.ageBand} onChange={(e) => set({ ageBand: e.target.value })} className={inputClass}>
          <option value="">{t.account.ageBandPlaceholder}</option>
          {ACCOUNT_AGE_BANDS.map((b) => (
            <option key={b} value={b}>
              {t.setup.ageBand(b)}
            </option>
          ))}
        </select>
      </Field>
      <label htmlFor={ids.adult} className="mt-4 flex min-h-11 items-center gap-3 px-1 text-[15px] font-bold">
        <input id={ids.adult} type="checkbox" checked={form.adultOk} onChange={(e) => set({ adultOk: e.target.checked })} className="size-5 accent-(--violet)" />
        {t.account.adultOk}
      </label>
      <p className="px-1 text-xs text-muted">{t.account.under15}</p>
      <details className="mt-3 rounded-[18px] bg-table px-4 py-3 text-sm">
        <summary className="min-h-6 cursor-pointer font-bold">{t.account.privacyTitle}</summary>
        <p className="mt-2 text-muted">{t.account.privacyText}</p>
      </details>
      <Button type="submit" className="mt-5 w-full" disabled={busy}>
        {t.account.signUp}
      </Button>
      <Feedback result={result} />
    </form>
  );
}

function ResetForm({ onBack }: { onBack: () => void }) {
  const emailId = useId();
  const [email, setEmail] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setResult(await requestPasswordReset(email));
  }
  return (
    <form onSubmit={submit} noValidate>
      <p className="text-[15px] text-muted">{t.account.resetIntro}</p>
      <Field id={emailId} label={t.account.email}>
        <input id={emailId} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
      </Field>
      <Button type="submit" className="mt-5 w-full">
        {t.account.sendReset}
      </Button>
      <Feedback result={result} />
      <button type="button" onClick={onBack} className="min-h-11 w-full text-sm font-bold text-violet">
        {t.account.backToSignIn}
      </button>
    </form>
  );
}

/* ─── Connecté : profil, données sauvegardées, historique, suppression ──── */
function SignedIn({ userId, email, name }: { userId: string; email: string | null; name: string }) {
  const nameId = useId();
  const [draft, setDraft] = useState(name);
  const [result, setResult] = useState<Result | null>(null);
  async function saveName(e: FormEvent) {
    e.preventDefault();
    setResult(await updateDisplayName(userId, draft));
  }
  return (
    <>
      <h2 className="font-display text-[28px] leading-tight font-extrabold tracking-[-0.03em]">{t.account.hello(name)}</h2>
      {email && <p className="text-sm text-muted">{email}</p>}

      <form onSubmit={saveName} className="mt-5 rounded-[24px] bg-surface p-4 shadow-soft" noValidate>
        <h3 className="text-sm font-bold">{t.account.profile}</h3>
        <Field id={nameId} label={t.account.displayName}>
          <div className="flex gap-2">
            <input id={nameId} maxLength={32} value={draft} onChange={(e) => setDraft(e.target.value)} className={inputClass} />
            <Button type="submit" size="md" variant="secondary">
              {t.account.save}
            </Button>
          </div>
        </Field>
        <Feedback result={result} />
      </form>

      <section className="mt-4 rounded-[24px] bg-surface p-4 shadow-soft">
        <h3 className="text-sm font-bold">{t.account.synced}</h3>
        <ul className="mt-2 flex flex-col gap-1.5 text-[15px]">
          {t.account.syncedItems.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <Icon name="check" size={16} strokeWidth={3} className="text-violet" />
              {item}
            </li>
          ))}
        </ul>
      </section>

      <History />

      <Button variant="secondary" className="mt-6 w-full" onClick={() => void signOut()}>
        {t.account.signOut}
      </Button>
      <DeleteAccount />
    </>
  );
}

function History() {
  const [entries, setEntries] = useState<HistoryEntry[] | null>(null);
  useEffect(() => {
    const client = getBrowserClient();
    if (client) void listHistory(client).then(setEntries);
  }, []);
  return (
    <section className="mt-4" aria-labelledby="history-title">
      <h3 id="history-title" className="mb-2 px-1 text-sm font-bold">
        {t.account.history}
      </h3>
      {entries === null ? (
        <p className="px-1 text-sm text-muted">{t.account.loading}</p>
      ) : entries.length === 0 ? (
        <p className="rounded-[22px] bg-table p-4 text-sm text-muted">{t.account.historyEmpty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {entries.map((h) => {
            const winners = h.participation === "coop" ? t.account.historyCoop : h.summary.winners.length ? h.summary.winners.join(", ") : t.account.historyNoWinner;
            const title = h.mode === "mix" ? t.setup.mix : (getGame(h.mode as GameId)?.meta.name ?? h.mode);
            return (
              <li key={h.id} className="flex items-center gap-3 rounded-[20px] bg-surface p-3 shadow-soft">
                <span aria-hidden className="flex -space-x-2">
                  {h.summary.players.slice(0, 3).map((p, i) => (
                    <Token key={i} avatar={p.avatar} size={26} />
                  ))}
                </span>
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate font-bold">{title}</span>
                  <span className="block truncate text-xs text-muted">
                    {t.account.historyDate(new Date(h.played_at))} · {t.account.historyItem(h.rounds, winners)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function DeleteAccount() {
  const inputId = useId();
  const [confirm, setConfirm] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  async function remove() {
    setBusy(true);
    setResult(await deleteAccount());
    setBusy(false);
  }
  return (
    <details className="mt-6 rounded-[24px] border-2 border-edge p-4">
      <summary className="min-h-6 cursor-pointer text-sm font-bold">{t.account.deleteTitle}</summary>
      <p className="mt-2 text-sm text-muted">{t.account.deleteText}</p>
      <label htmlFor={inputId} className="mt-3 block text-sm font-bold">
        {t.account.deleteConfirmLabel}
      </label>
      <input id={inputId} value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" className={`${inputClass} mt-1.5`} />
      <Button variant="secondary" size="md" className="mt-3 w-full" disabled={busy || confirm.trim() !== t.account.deleteConfirmWord} onClick={() => void remove()}>
        {t.account.deleteButton}
      </Button>
      <Feedback result={result} />
    </details>
  );
}
