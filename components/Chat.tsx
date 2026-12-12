"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { fmtTime } from "@/lib/format";
import { AUTHOR_COLS, type Author, type Message } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { ReportButton } from "./ReportButton";
import { Oleg, OlegSvg, useOlegSettings } from "./Oleg";
import { OLEG_MOODS, chatPhrases, olegSay, parseSticker, stickerCode } from "@/lib/oleg";
import { ErrorBox, Spinner, errorText } from "./ui";

type ChatMessage = Message & { author?: Author | null };

const LIMIT = 200;

/** Shared chat of one section. New messages arrive live via Supabase Realtime. */
export function Chat({ sectionId }: { sectionId: string }) {
  const { userId, profile } = useAuth();
  const isAdmin = Boolean(profile?.is_admin);
  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const authors = useRef(new Map<string, Author>());
  const stickToBottom = useRef(true);
  const [stickers, setStickers] = useState(false);
  const saidHi = useRef(false);
  const oleg = useOlegSettings();

  const authorFor = useCallback(async (id: string) => {
    const cached = authors.current.get(id);
    if (cached) return cached;
    const { data } = await supabase().from("profiles").select(AUTHOR_COLS).eq("id", id).maybeSingle();
    if (data) authors.current.set(id, data as Author);
    return (data as Author) ?? null;
  }, []);

  // Load the latest messages, then listen for new / deleted ones.
  useEffect(() => {
    const sb = supabase();
    let cancelled = false;

    (async () => {
      const { data, error } = await sb
        .from("messages")
        .select(`*, author:profiles(${AUTHOR_COLS})`)
        .eq("section_id", sectionId)
        .order("created_at", { ascending: false })
        .limit(LIMIT);
      if (cancelled) return;
      if (error) setError(errorText(error));
      const list = ((data as ChatMessage[]) ?? []).reverse();
      list.forEach((m) => m.author && authors.current.set(m.user_id, m.author));
      setMessages(list);
    })();

    const channel = sb
      .channel(`chat-${sectionId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `section_id=eq.${sectionId}` },
        async (payload) => {
          const m = payload.new as Message;
          const author = await authorFor(m.user_id);
          setMessages((prev) => (prev && !prev.some((x) => x.id === m.id) ? [...prev, { ...m, author }] : prev));
        }
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload) => {
        const id = (payload.old as { id?: string }).id;
        if (id) setMessages((prev) => prev?.filter((x) => x.id !== id) ?? prev);
      })
      .subscribe();

    return () => {
      cancelled = true;
      sb.removeChannel(channel);
    };
  }, [sectionId, authorFor]);

  // Remember whether the user is reading old messages (then don't jump down).
  useEffect(() => {
    const onScroll = () => {
      stickToBottom.current = window.innerHeight + window.scrollY >= document.body.scrollHeight - 120;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useLayoutEffect(() => {
    if (messages && stickToBottom.current) window.scrollTo({ top: document.body.scrollHeight });
  }, [messages]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    if (await post(body)) {
      setText("");
      if (!saidHi.current) {
        saidHi.current = true;
        olegSay("wink", "Nice one! 💬");
      }
    }
  }

  async function sendSticker(mood: (typeof OLEG_MOODS)[number]) {
    setStickers(false);
    await post(stickerCode(mood));
  }

  /** Sends a message (text or sticker). Returns true on success. */
  async function post(body: string) {
    if (sending) return false;
    setSending(true);
    setError(null);
    const { data, error } = await supabase()
      .from("messages")
      .insert({ section_id: sectionId, body })
      .select("*")
      .single();
    setSending(false);
    if (error) {
      setError(errorText(error));
      return false;
    }
    stickToBottom.current = true;
    // Show it right away (Realtime will deliver the same message; duplicates are skipped).
    const mine = profile as Author | null;
    setMessages((prev) => (prev && !prev.some((x) => x.id === data.id) ? [...prev, { ...(data as Message), author: mine }] : prev));
    return true;
  }

  async function remove(id: string) {
    if (!confirm("Delete this message?")) return;
    const { error } = await supabase().from("messages").delete().eq("id", id);
    if (error) alert(errorText(error));
    else setMessages((prev) => prev?.filter((x) => x.id !== id) ?? prev);
  }

  if (messages === null) return <Spinner />;

  return (
    <div className={stickers ? "pb-56" : "pb-20"}>
      {error && <ErrorBox>{error}</ErrorBox>}
      {messages.length === 0 ? (
        <div className="py-6">
          <Oleg phrases={["No messages yet — be the first! 👋", ...chatPhrases]} size={72} />
        </div>
      ) : (
        <ul className="space-y-3">
          {messages.map((m, i) => {
            const mine = m.user_id === userId;
            const prev = messages[i - 1];
            const grouped = prev && prev.user_id === m.user_id && new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < 5 * 60_000;
            const name = m.author?.name ?? "Player";
            const sticker = parseSticker(m.body);
            return (
              <li key={m.id} className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""} ${grouped ? "-mt-2" : ""}`}>
                <div className="w-8 shrink-0">{!grouped && <Avatar name={name} url={m.author?.avatar_url} size={32} />}</div>
                <div className={`max-w-[78%] ${mine ? "items-end text-right" : ""} flex flex-col`}>
                  {!grouped && (
                    <div className="mb-0.5 px-1 text-xs text-gray-500">
                      <span className="font-semibold text-gray-700">{mine ? "You" : name}</span>
                      {m.author?.country && ` · ${m.author.country}`} · {fmtTime(m.created_at)}
                    </div>
                  )}
                  {sticker ? (
                    <div className={mine ? "self-end" : ""}>
                      <OlegSvg size={84} mood={sticker} headband={oleg.headband} ring={false} />
                    </div>
                  ) : (
                    <div
                      className={`rounded-2xl px-3 py-2 text-left text-[15px] leading-snug break-words whitespace-pre-wrap ${
                        mine ? "rounded-br-md bg-court-600 text-white" : "rounded-bl-md border border-gray-200 bg-white"
                      }`}
                    >
                      {m.body}
                    </div>
                  )}
                  {mine ? (
                    <button onClick={() => remove(m.id)} className="mt-0.5 px-1 text-xs text-gray-400 hover:text-red-600">
                      Delete
                    </button>
                  ) : (
                    <span className="mt-0.5 flex items-center gap-3 px-1">
                      <ReportButton messageId={m.id} />
                      {isAdmin && (
                        <button onClick={() => remove(m.id)} className="text-xs font-semibold text-red-600">
                          Delete (admin)
                        </button>
                      )}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <form
        onSubmit={send}
        className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 border-t border-gray-200 bg-white/95 backdrop-blur"
      >
        {stickers && (
          <div className="mx-auto grid max-w-xl grid-cols-5 gap-1 border-b border-gray-100 px-4 py-2 sm:grid-cols-9">
            {OLEG_MOODS.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => sendSticker(m)}
                className="flex items-center justify-center rounded-xl py-1 hover:bg-court-50 active:scale-95"
                aria-label={`Send Oleg sticker: ${m}`}
              >
                <OlegSvg size={44} mood={m} headband={oleg.headband} ring={false} />
              </button>
            ))}
          </div>
        )}
        <div className="mx-auto flex max-w-xl items-end gap-2 px-4 py-2">
          <button
            type="button"
            onClick={() => setStickers((v) => !v)}
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-2xl ${stickers ? "bg-court-100" : "bg-gray-100"}`}
            aria-label="Oleg stickers"
          >
            🥑
          </button>
          <textarea
            className="input max-h-32 min-h-11 resize-none py-2"
            rows={1}
            placeholder="Message…"
            value={text}
            maxLength={1000}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) {
                e.preventDefault();
                send(e);
              }
            }}
          />
          <button className="btn-primary h-11 shrink-0 px-4" disabled={sending || !text.trim()}>
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
