"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { Segmented } from "@/components/ui/Pill";
import { AGE_BANDS, type AgeBandId } from "@/engine/core/types";
import { t } from "@/i18n";
import { formatRoomCode, normalizeRoomCode } from "@/multiplayer/code";
import type { Snapshot } from "@/multiplayer/service";
import { api, ensureIdentity, errorMessage, loadProfile, saveProfile } from "./api";
import { Room } from "./Room";

const inputClass =
  "min-h-13 w-full rounded-[18px] border-2 border-edge bg-surface px-4 text-base font-semibold text-ink placeholder:text-muted focus:border-violet focus:outline-none";

function setUrlCode(code: string | null) {
  const url = code ? `/salon?code=${code}` : "/salon";
  window.history.replaceState(null, "", url);
}

/** Point d'entrée « Chacun son téléphone » : créer ou rejoindre un salon, puis jouer. */
export function MultiplayerApp() {
  const router = useRouter();
  const [room, setRoom] = useState<{ code: string; snapshot: Snapshot } | null>(null);
  const [prefill, setPrefill] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  // Lien ou QR code (?code=…) : si l'on est déjà membre, on reprend la partie directement.
  useEffect(() => {
    const code = normalizeRoomCode(new URLSearchParams(window.location.search).get("code") ?? "");
    void (async () => {
      if (code) {
        const identity = await ensureIdentity();
        if (identity.ok) {
          const r = await api.snapshot(code);
          if (r.ok) setRoom({ code, snapshot: r.data.snapshot });
          else setPrefill(code);
        } else setPrefill(code);
      }
      setReady(true);
    })();
  }, []);

  if (!ready) return <p className="mt-10 text-center text-muted">{t.multi.connecting}</p>;
  if (room)
    return (
      <Room
        code={room.code}
        initial={room.snapshot}
        onLeave={() => {
          setUrlCode(null);
          setRoom(null);
          router.push("/");
        }}
      />
    );
  return (
    <Entry
      prefillCode={prefill}
      onEnter={(code, snapshot) => {
        setUrlCode(code);
        setRoom({ code, snapshot });
      }}
    />
  );
}

function Entry({ prefillCode, onEnter }: { prefillCode: string | null; onEnter: (code: string, snapshot: Snapshot) => void }) {
  const router = useRouter();
  const ids = { name: useId(), age: useId(), code: useId() };
  const [mode, setMode] = useState<"create" | "join">(prefillCode ? "join" : "create");
  const [name, setName] = useState("");
  const [ageBand, setAgeBand] = useState("");
  const [code, setCode] = useState(prefillCode ? formatRoomCode(prefillCode) : "");
  const [peek, setPeek] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const p = loadProfile();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName(p.name);
    setAgeBand(p.ageBand);
  }, []);

  // Aperçu du salon dès que le code est complet : « Salon de Léa · 3 joueurs ».
  const normalized = normalizeRoomCode(code);
  useEffect(() => {
    if (mode !== "join" || !normalized) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPeek(null);
      return;
    }
    let cancelled = false;
    void api.peek(normalized).then((r) => !cancelled && setPeek(r.ok ? t.multi.joinRoomOf(r.data.hostName, r.data.players) : errorMessage(r.error)));
    return () => {
      cancelled = true;
    };
  }, [mode, normalized]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) return setError(errorMessage("name_required"));
    if (mode === "join" && !normalized) return setError(errorMessage("invalid_code"));
    setBusy(true);
    const identity = await ensureIdentity();
    if (!identity.ok) {
      setBusy(false);
      return setError(errorMessage(identity.error));
    }
    saveProfile({ name: name.trim(), ageBand });
    const info = { name: name.trim(), ageBand: (ageBand || undefined) as AgeBandId | undefined };
    const r = mode === "create" ? await api.create(info) : await api.join(normalized!, info);
    setBusy(false);
    if (!r.ok) return setError(errorMessage(r.error, r.detail));
    onEnter(r.data.code, r.data.snapshot);
  }

  return (
    <div className="anim-fade-up">
      <button type="button" onClick={() => router.push("/")} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted">
        <Icon name="arrowLeft" size={16} /> {t.multi.back}
      </button>
      <h1 className="mt-1 font-display text-[34px] leading-[1.04] font-extrabold tracking-[-0.035em]">{t.multi.title}</h1>
      <p className="mt-2 text-[15px] text-muted">{t.multi.intro}</p>

      <div className="mt-5">
        <Segmented
          label={t.multi.title}
          value={mode}
          options={[
            { value: "create", label: t.multi.create },
            { value: "join", label: t.multi.join },
          ]}
          onChange={setMode}
        />
        <p className="mt-2 px-2 text-sm text-muted">{mode === "create" ? t.multi.createHint : t.multi.joinHint}</p>
      </div>

      <form onSubmit={submit} className="mt-4 flex flex-col gap-3" noValidate>
        {mode === "join" && (
          <div>
            <label htmlFor={ids.code} className="block px-1 text-sm font-bold">
              {t.multi.codeLabel}
            </label>
            <input
              id={ids.code}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 7))}
              placeholder={t.multi.codePlaceholder}
              autoComplete="off"
              autoCapitalize="characters"
              className={`${inputClass} mt-1.5 font-display text-2xl tracking-[0.15em]`}
            />
            {peek && <p className="mt-1.5 px-1 text-sm font-semibold">{peek}</p>}
          </div>
        )}
        <div>
          <label htmlFor={ids.name} className="block px-1 text-sm font-bold">
            {t.multi.yourName}
          </label>
          <input id={ids.name} value={name} onChange={(e) => setName(e.target.value)} maxLength={16} autoComplete="nickname" className={`${inputClass} mt-1.5`} />
        </div>
        <div>
          <label htmlFor={ids.age} className="block px-1 text-sm font-bold">
            {t.multi.yourAge}
          </label>
          <select id={ids.age} value={ageBand} onChange={(e) => setAgeBand(e.target.value)} className={`${inputClass} mt-1.5`}>
            <option value="">{t.multi.ageUnknown}</option>
            {AGE_BANDS.map((b) => (
              <option key={b.id} value={b.id}>
                {t.setup.ageBand(b.id)}
              </option>
            ))}
          </select>
          <p className="mt-1 px-1 text-xs text-muted">{t.multi.ageHint}</p>
        </div>
        <Button type="submit" className="mt-2 w-full" disabled={busy}>
          {busy ? t.multi.connecting : mode === "create" ? t.multi.createButton : t.multi.joinButton}
        </Button>
        <p role="status" className="min-h-5 px-1 text-sm font-semibold">
          {error}
        </p>
      </form>
    </div>
  );
}
