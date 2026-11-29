"use client";

import type { RealtimeChannel } from "@supabase/supabase-js";
import { useCallback, useEffect, useRef, useState } from "react";
import { getBrowserClient } from "@/lib/supabase/browser";
import type { RoomAction } from "@/multiplayer/room";
import type { Snapshot } from "@/multiplayer/service";
import { api, transport, type ApiResult, type RoomResponse } from "./api";

export type ConnectionStatus = "connecting" | "live" | "offline";

interface PublicMessage {
  version: number;
  serverNow: number;
  view: Snapshot["view"];
}
interface PrivateMessage {
  version: number;
  serverNow: number;
  me: Snapshot["me"];
}

/**
 * Connexion à un salon : instantané initial, mises à jour en temps réel (ou interrogation régulière
 * en mode test), rattrapage après une coupure, décalage d'horloge avec le serveur et présence.
 * L'état affiché vient toujours du serveur : le client ne calcule jamais les règles.
 */
export function useRoom(code: string, initial: Snapshot | null) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(initial);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [online, setOnline] = useState<Set<string> | null>(null);
  const [offset, setOffset] = useState(0);
  const versionRef = useRef(initial?.version ?? 0);

  const apply = useCallback((next: Snapshot) => {
    if (next.version < versionRef.current) return;
    versionRef.current = next.version;
    setOffset(next.serverNow - Date.now());
    setSnapshot(next);
  }, []);

  const refresh = useCallback(async () => {
    const r = await api.snapshot(code);
    if (r.ok) apply(r.data.snapshot);
    return r;
  }, [code, apply]);

  useEffect(() => {
    let cancelled = false;
    if (transport === "polling") {
      void refresh().then((r) => !cancelled && setStatus(r.ok ? "live" : "offline"));
      const timer = setInterval(() => void refresh().then((r) => !cancelled && setStatus(r.ok ? "live" : "offline")), 700);
      return () => {
        cancelled = true;
        clearInterval(timer);
      };
    }
    const client = getBrowserClient();
    if (!client) return;
    const channels: RealtimeChannel[] = [];
    void (async () => {
      const { data } = await client.auth.getSession();
      const me = data.session?.user.id;
      if (!me || cancelled) return;
      await client.realtime.setAuth();
      const room = client.channel(`room:${code}`, { config: { private: true, presence: { key: me } } });
      room
        .on("broadcast", { event: "state" }, ({ payload }) => {
          const msg = payload as PublicMessage;
          if (msg.version <= versionRef.current) return;
          const gap = msg.version > versionRef.current + 1;
          setSnapshot((prev) => (prev ? { ...prev, version: msg.version, serverNow: msg.serverNow, view: msg.view } : prev));
          versionRef.current = msg.version;
          setOffset(msg.serverNow - Date.now());
          // Messages manqués : on relit l'instantané complet (vue privée comprise).
          if (gap) void refresh();
        })
        .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(room.presenceState()))))
        .subscribe((s) => {
          if (cancelled) return;
          if (s === "SUBSCRIBED") {
            setStatus("live");
            void room.track({ at: Date.now() });
            void refresh();
          } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT" || s === "CLOSED") {
            setStatus("offline");
          }
        });
      const mine = client.channel(`room:${code}:${me}`, { config: { private: true } });
      mine
        .on("broadcast", { event: "private" }, ({ payload }) => {
          const msg = payload as PrivateMessage;
          setSnapshot((prev) => (prev && msg.version >= prev.version ? { ...prev, me: msg.me } : prev));
        })
        .subscribe();
      channels.push(room, mine);
    })();
    const onOnline = () => void refresh();
    window.addEventListener("online", onOnline);
    return () => {
      cancelled = true;
      window.removeEventListener("online", onOnline);
      channels.forEach((c) => void client.removeChannel(c));
    };
  }, [code, refresh]);

  const act = useCallback(
    async (action: RoomAction): Promise<ApiResult<RoomResponse>> => {
      const r = await api.act(code, action);
      if (r.ok) apply(r.data.snapshot);
      return r;
    },
    [code, apply],
  );

  return { snapshot, status, online, offset, act, refresh };
}
