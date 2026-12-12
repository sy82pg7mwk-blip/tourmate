"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { previewText, toast } from "@/lib/chat";
import type { Message } from "@/lib/types";
import { useAuth } from "./AuthProvider";

type Unread = {
  /** unread messages per room (place id or private chat id) */
  counts: Record<string, number>;
  /** ids of my private chats (to tell them from places) */
  dmTotal: number;
  placesTotal: number;
  /** grows every time something new arrives — pages can reload on change */
  version: number;
  refresh: () => void;
};

const Ctx = createContext<Unread>({ counts: {}, dmTotal: 0, placesTotal: 0, version: 0, refresh: () => {} });
export const useUnread = () => useContext(Ctx);

/**
 * Keeps the unread badges fresh: asks the database on start, when the app
 * comes back to the screen, when a chat is read, and when a new message arrives.
 * Also shows a small pop-up for new private messages.
 */
export function UnreadProvider({ children }: { children: React.ReactNode }) {
  const { userId, profile } = useAuth();
  const path = usePathname();
  const pathRef = useRef(path);
  pathRef.current = path;
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [dmIds, setDmIds] = useState<Set<string>>(new Set());
  const [version, setVersion] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enabled = Boolean(userId && profile);

  const load = useCallback(async () => {
    const sb = supabase();
    const [u, t] = await Promise.all([sb.rpc("my_unread"), sb.from("dm_threads").select("id")]);
    if (u.error) return; // the chat update is not installed yet — no badges
    const map: Record<string, number> = {};
    for (const r of (u.data as { room_id: string; unread: number }[]) ?? []) map[r.room_id] = r.unread;
    setCounts(map);
    setDmIds(new Set(((t.data as { id: string }[]) ?? []).map((x) => x.id)));
  }, []);

  const refresh = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(load, 600);
  }, [load]);

  useEffect(() => {
    if (!enabled) return;
    load();
    const onRead = () => refresh();
    const onVisible = () => document.visibilityState === "visible" && refresh();
    window.addEventListener("chat:read", onRead);
    document.addEventListener("visibilitychange", onVisible);

    const sb = supabase();
    const channel = sb
      .channel("unread-watch")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, async (payload) => {
        const m = payload.new as Message;
        if (m.user_id === userId) return;
        setVersion((v) => v + 1);
        refresh();
        // Pop-up for a private message, unless that chat is open right now
        if (m.thread_id && pathRef.current !== `/chats/${m.thread_id}`) {
          const { data } = await sb.from("profiles").select("name,avatar_url").eq("id", m.user_id).maybeSingle();
          const name = (data as { name: string } | null)?.name ?? "Player";
          toast({
            text: `${name}: ${previewText(m)}`,
            href: `/chats/${m.thread_id}`,
            avatar: { name, url: (data as { avatar_url: string | null } | null)?.avatar_url ?? null },
          });
          navigator.vibrate?.(40);
        }
      })
      .subscribe();

    return () => {
      window.removeEventListener("chat:read", onRead);
      document.removeEventListener("visibilitychange", onVisible);
      sb.removeChannel(channel);
    };
  }, [enabled, userId, load, refresh]);

  let dmTotal = 0;
  let placesTotal = 0;
  for (const [room, n] of Object.entries(counts)) {
    if (dmIds.has(room)) dmTotal += n;
    else placesTotal += n;
  }

  // "(3) TourMate" in the tab and a number on the installed app icon
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\) /, "");
    document.title = dmTotal ? `(${dmTotal}) ${base}` : base;
    const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    if (dmTotal) nav.setAppBadge?.(dmTotal).catch(() => {});
    else nav.clearAppBadge?.().catch(() => {});
  }, [dmTotal, path]);

  return <Ctx.Provider value={{ counts, dmTotal, placesTotal, version, refresh }}>{children}</Ctx.Provider>;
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
