"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "./AuthProvider";

type Unread = {
  /** unread chat messages per place id */
  counts: Record<string, number>;
  total: number;
  refresh: () => void;
};

const Ctx = createContext<Unread>({ counts: {}, total: 0, refresh: () => {} });
export const useUnread = () => useContext(Ctx);

/**
 * Unread badges for place chats. Asks the database on start, when the app
 * comes back to the screen, after a chat is read, and (at most every few
 * seconds) when new messages arrive.
 */
export function UnreadProvider({ children }: { children: React.ReactNode }) {
  const { userId, profile } = useAuth();
  const [counts, setCounts] = useState<Record<string, number>>({});
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enabled = Boolean(userId && profile);

  const load = useCallback(async () => {
    const { data, error } = await supabase().rpc("my_unread");
    if (error) return; // the chat update is not installed yet — no badges
    const map: Record<string, number> = {};
    for (const r of (data as { room_id: string; unread: number }[]) ?? []) map[r.room_id] = r.unread;
    setCounts(map);
  }, []);

  const refresh = useCallback(() => {
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      load();
    }, 2500);
  }, [load]);

  useEffect(() => {
    if (!enabled) return;
    load();
    const onRead = () => load();
    const onVisible = () => document.visibilityState === "visible" && load();
    window.addEventListener("chat:read", onRead);
    document.addEventListener("visibilitychange", onVisible);
    const sb = supabase();
    const channel = sb
      .channel("unread-watch")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, (p) => {
        if ((p.new as { user_id: string }).user_id !== userId) refresh();
      })
      .subscribe();
    return () => {
      window.removeEventListener("chat:read", onRead);
      document.removeEventListener("visibilitychange", onVisible);
      sb.removeChannel(channel);
    };
  }, [enabled, userId, load, refresh]);

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return <Ctx.Provider value={{ counts, total, refresh }}>{children}</Ctx.Provider>;
}

/** Green round number, like in messengers */
export function Badge({ n, className = "" }: { n: number; className?: string }) {
  if (!n) return null;
  return (
    <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-court-600 px-1.5 text-[11px] font-bold text-white ${className}`}>
      {n > 99 ? "99+" : n}
    </span>
  );
}
