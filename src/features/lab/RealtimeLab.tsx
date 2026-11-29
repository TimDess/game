"use client";

import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { t } from "@/i18n";
import { getBrowserClient } from "@/lib/supabase/browser";

/*
 * Spike Realtime (jetable) : salon privé `labo:<CODE>`, présence, mesure d'aller-retour,
 * buzzer, reconnexion et test d'étanchéité. Valide les briques du multijoueur (Phase 5).
 */

interface Member {
  key: string;
  name: string;
}

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4));
  return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

async function ensureUser(client: SupabaseClient): Promise<{ id: string } | { error: string }> {
  const { data } = await client.auth.getSession();
  if (data.session?.user) return { id: data.session.user.id };
  const { data: anon, error } = await client.auth.signInAnonymously();
  if (error || !anon.user) return { error: error?.code === "anonymous_provider_disabled" ? t.lab.anonymousOff : t.lab.joinError(error?.message ?? "?") };
  return { id: anon.user.id };
}

export function RealtimeLab() {
  const client = getBrowserClient();
  const codeId = useId();
  const nameId = useId();
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [phase, setPhase] = useState<"idle" | "joining" | "joined">("idle");
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState("CONNECTING");
  const [reconnects, setReconnects] = useState(0);
  const [members, setMembers] = useState<Member[]>([]);
  const [rtts, setRtts] = useState<number[]>([]);
  const [buzz, setBuzz] = useState<string | null>(null);
  const [spy, setSpy] = useState<null | "pending" | "refused" | "leak" | "timeout">(null);
  const [log, setLog] = useState<string[]>([]);
  const [myId, setMyId] = useState("");
  const channelRef = useRef<RealtimeChannel | null>(null);
  const meRef = useRef<string>("");
  const sentRef = useRef(new Map<string, number>());
  const subscribedOnce = useRef(false);

  const addLog = useCallback((line: string) => {
    const time = new Date().toLocaleTimeString(t.intlLocale);
    setLog((l) => [`${time} · ${line}`, ...l].slice(0, 30));
  }, []);

  // Code proposé au premier affichage (aléatoire : lu après montage, jamais pendant le rendu serveur).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCode(randomCode());
  }, []);

  useEffect(() => {
    const on = () => addLog(t.lab.online);
    const off = () => addLog(t.lab.offline);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, [addLog]);

  useEffect(
    () => () => {
      if (channelRef.current && client) void client.removeChannel(channelRef.current);
    },
    [client],
  );

  async function join() {
    if (!client) return;
    const room = code.trim().toUpperCase();
    const display = name.trim().slice(0, 16) || "?";
    setPhase("joining");
    setError(null);
    const user = await ensureUser(client);
    if ("error" in user) {
      setError(user.error);
      setPhase("idle");
      return;
    }
    meRef.current = user.id;
    setMyId(user.id);
    const { error: memberError } = await client.from("labo_members").insert({ room_code: room });
    if (memberError && memberError.code !== "23505") {
      setError(t.lab.joinError(memberError.message));
      setPhase("idle");
      return;
    }
    await client.realtime.setAuth();
    const channel = client.channel(`labo:${room}`, { config: { private: true, broadcast: { self: false }, presence: { key: user.id } } });
    channel
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState<{ name: string }>();
        setMembers(Object.entries(state).map(([key, metas]) => ({ key, name: metas[0]?.name ?? "?" })));
      })
      .on("broadcast", { event: "ping" }, ({ payload }) => {
        void channel.send({ type: "broadcast", event: "pong", payload: { id: payload.id, to: payload.from } });
      })
      .on("broadcast", { event: "pong" }, ({ payload }) => {
        if (payload.to !== meRef.current) return;
        const sent = sentRef.current.get(payload.id);
        if (sent !== undefined) setRtts((r) => [...r, Math.round(performance.now() - sent)].slice(-20));
      })
      .on("broadcast", { event: "buzz" }, ({ payload }) => {
        setBuzz(t.lab.buzzed(payload.name, Math.max(0, Date.now() - payload.at)));
        addLog(`buzz · ${payload.name}`);
      })
      .subscribe(async (s, err) => {
        setStatus(s);
        addLog(`${t.lab.statuses[s] ?? s}${err ? ` (${err.message})` : ""}`);
        if (s === "SUBSCRIBED") {
          if (subscribedOnce.current) setReconnects((n) => n + 1);
          subscribedOnce.current = true;
          await channel.track({ name: display });
        }
      });
    channelRef.current = channel;
    setPhase("joined");
  }

  async function leave() {
    if (!client || !channelRef.current) return;
    await client.removeChannel(channelRef.current);
    channelRef.current = null;
    subscribedOnce.current = false;
    await client.from("labo_members").delete().eq("room_code", code.trim().toUpperCase());
    setPhase("idle");
    setMembers([]);
    setRtts([]);
    setBuzz(null);
    setStatus("CLOSED");
  }

  function ping() {
    const id = crypto.randomUUID();
    sentRef.current.set(id, performance.now());
    void channelRef.current?.send({ type: "broadcast", event: "ping", payload: { id, from: meRef.current } });
  }

  function sendBuzz() {
    void channelRef.current?.send({ type: "broadcast", event: "buzz", payload: { name: name.trim() || "?", at: Date.now() } });
    setBuzz(t.lab.buzzedSelf);
  }

  async function testIsolation() {
    if (!client) return;
    setSpy("pending");
    let other = randomCode();
    while (other === code.trim().toUpperCase()) other = randomCode();
    const spyChannel = client.channel(`labo:${other}`, { config: { private: true } });
    const finish = async (result: "refused" | "leak" | "timeout") => {
      clearTimeout(timer);
      setSpy(result);
      addLog(`étanchéité · ${result}`);
      await client.removeChannel(spyChannel);
    };
    const timer = setTimeout(() => void finish("timeout"), 10000);
    spyChannel.subscribe((s, err) => {
      if (s === "SUBSCRIBED") void finish("leak");
      else if (s === "CHANNEL_ERROR") {
        if (err) addLog(`étanchéité · ${err.message}`);
        void finish("refused");
      }
    });
  }

  if (!client) return <p className="mt-6 rounded-[18px] bg-table p-4 text-sm">{t.lab.disabled}</p>;

  const avg = rtts.length ? Math.round(rtts.reduce((a, b) => a + b, 0) / rtts.length) : 0;
  const inputClass = "min-h-12 w-full rounded-[18px] border-2 border-edge bg-surface px-4 text-base font-semibold text-ink focus:border-violet focus:outline-none";

  return (
    <div className="mt-5 flex flex-col gap-4">
      {phase !== "joined" ? (
        <section className="rounded-[24px] bg-surface p-4 shadow-soft">
          <label htmlFor={codeId} className="block px-1 text-sm font-bold">
            {t.lab.code}
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              id={codeId}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
              className={`${inputClass} font-display text-2xl tracking-[0.2em]`}
              autoComplete="off"
            />
            <Button variant="secondary" size="md" onClick={() => setCode(randomCode())}>
              {t.lab.newCode}
            </Button>
          </div>
          <label htmlFor={nameId} className="mt-3 block px-1 text-sm font-bold">
            {t.lab.name}
          </label>
          <input id={nameId} value={name} onChange={(e) => setName(e.target.value)} maxLength={16} className={`${inputClass} mt-1.5`} />
          <Button className="mt-4 w-full" disabled={phase === "joining" || code.length < 4} onClick={() => void join()}>
            {phase === "joining" ? t.lab.joining : t.lab.join}
          </Button>
          {error && (
            <p role="alert" className="mt-2 text-sm font-semibold">
              {error}
            </p>
          )}
        </section>
      ) : (
        <>
          <section className="rounded-[24px] bg-surface p-4 shadow-soft" aria-live="polite">
            <p className="text-sm font-bold text-muted">
              {t.lab.code} · <span className="font-display text-lg tracking-[0.2em] text-ink">{code}</span>
            </p>
            <p className="mt-1 font-bold">
              {t.lab.status} : <span className={status === "SUBSCRIBED" ? "text-violet" : ""}>{t.lab.statuses[status] ?? status}</span>
              <span className="ml-2 text-sm font-semibold text-muted">· {t.lab.reconnections(reconnects)}</span>
            </p>
            <h2 className="mt-3 text-sm font-bold">{t.lab.members(members.length)}</h2>
            <ul className="mt-1.5 flex flex-wrap gap-2">
              {members.map((m) => (
                <li key={m.key} className="rounded-full bg-table px-3 py-1.5 text-sm font-bold">
                  {m.name}
                  {m.key === myId ? ` (${t.lab.you})` : ""}
                </li>
              ))}
            </ul>
          </section>

          <Button className="min-h-24 w-full text-2xl" onClick={sendBuzz}>
            {t.lab.buzz}
          </Button>
          {buzz && <p className="rounded-[18px] bg-mint px-4 py-3 text-sm font-semibold text-piece-ink">{buzz}</p>}

          <section className="rounded-[24px] bg-surface p-4 shadow-soft">
            <Button variant="secondary" size="md" className="w-full" onClick={ping}>
              {t.lab.ping}
            </Button>
            <p className="mt-2 text-xs text-muted">{t.lab.pingHint}</p>
            <p className="mt-2 text-sm font-semibold">{rtts.length ? t.lab.rtt(rtts.at(-1)!, avg, rtts.length) : t.lab.noRtt}</p>
          </section>

          <section className="rounded-[24px] bg-surface p-4 shadow-soft">
            <Button variant="secondary" size="md" className="w-full" disabled={spy === "pending"} onClick={() => void testIsolation()}>
              {t.lab.spy}
            </Button>
            <p className="mt-2 text-xs text-muted">{t.lab.spyHint}</p>
            {spy && (
              <p role="status" className="mt-2 text-sm font-semibold">
                {spy === "pending" ? t.lab.spyPending : spy === "refused" ? t.lab.spyRefused : spy === "leak" ? t.lab.spyLeak : t.lab.spyTimeout}
              </p>
            )}
          </section>

          <Button variant="ghost" size="md" onClick={() => void leave()}>
            {t.lab.leave}
          </Button>
        </>
      )}

      {log.length > 0 && (
        <section>
          <h2 className="px-1 text-sm font-bold">{t.lab.log}</h2>
          <ol className="mt-1.5 rounded-[18px] bg-table p-3 font-mono text-xs leading-relaxed">
            {log.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
