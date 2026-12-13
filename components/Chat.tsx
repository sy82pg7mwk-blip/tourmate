"use client";

import Link from "next/link";
import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { type ChatMessage, dayLabel, hhmm, markRead, nameColor, previewText, removeChatPhoto, toast, uploadChatPhoto } from "@/lib/chat";
import { useBottomOverlay } from "@/lib/overlay";
import { AUTHOR_COLS, type Author, type Message, type Section } from "@/lib/types";
import { OLEG_MOODS, chatPhrases, olegSay, parseSticker, stickerCode } from "@/lib/oleg";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { MessageSheet } from "./MessageSheet";
import { Oleg, OlegSvg, useOlegSettings } from "./Oleg";
import { PhotoViewer } from "./PhotoViewer";
import { PlayerSheet } from "./PlayerSheet";
import { Spinner, errorText } from "./ui";

const PAGE = 50;
type Reactions = Record<string, Record<string, string>>; // message id -> player id -> emoji
type Quoted = Pick<Message, "id" | "body" | "image_url" | "user_id"> & { author?: { name: string } | null };

/** Height/offset of the visible screen area (shrinks when the phone keyboard opens) */
function useVisibleViewport() {
  const [box, setBox] = useState<{ h: number; top: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const on = () => setBox({ h: Math.round(vv.height), top: Math.round(vv.offsetTop) });
    on();
    vv.addEventListener("resize", on);
    vv.addEventListener("scroll", on);
    return () => {
      vv.removeEventListener("resize", on);
      vv.removeEventListener("scroll", on);
    };
  }, []);
  return box;
}

/**
 * Full-screen group chat of a place (like WhatsApp / Telegram):
 * replies, reactions, photos, editing, stickers, "typing…", unread mark.
 */
export function ChatScreen({ section }: { section: Section }) {
  const { userId, profile } = useAuth();
  const me = userId!;
  const isAdmin = Boolean(profile?.is_admin);
  const oleg = useOlegSettings();
  const viewport = useVisibleViewport();
  const overlay = useBottomOverlay();

  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [reactions, setReactions] = useState<Reactions>({});
  const [quoted, setQuoted] = useState<Record<string, Quoted>>({});
  const [unreadFrom, setUnreadFrom] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [sheetFor, setSheetFor] = useState<ChatMessage | null>(null);
  const [player, setPlayer] = useState<Author | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);

  const [online, setOnline] = useState(0);
  const [typing, setTyping] = useState<Record<string, string>>({}); // player id -> name
  const [farFromBottom, setFarFromBottom] = useState(false);
  const [newBelow, setNewBelow] = useState(0);

  const scroller = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const authors = useRef(new Map<string, Author>());
  const listRef = useRef<ChatMessage[]>([]);
  const reactionsRef = useRef<Reactions>({});
  const channelRef = useRef<RealtimeChannel | null>(null);
  const typingTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const files = useRef(new Map<string, File>()); // photos of unsent messages, for "retry"
  const loadingOlder = useRef(false);
  const markTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saidHi = useRef(false);

  listRef.current = messages ?? [];
  reactionsRef.current = reactions;

  // the page behind must not scroll (important on iPhone)
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // ---------- helpers ----------
  const atBottom = () => (scroller.current ? scroller.current.scrollTop > -80 : true); // column-reverse: 0 = bottom
  const scrollToBottom = (smooth = true) => scroller.current?.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });

  const authorFor = useCallback(async (id: string) => {
    const cached = authors.current.get(id);
    if (cached) return cached;
    const { data } = await supabase().from("profiles").select(AUTHOR_COLS).eq("id", id).maybeSingle();
    if (data) authors.current.set(id, data as Author);
    return (data as Author) ?? null;
  }, []);

  const markSoon = useCallback(() => {
    if (markTimer.current) return;
    markTimer.current = setTimeout(() => {
      markTimer.current = null;
      if (document.visibilityState === "visible") markRead(section.id).catch(() => {});
    }, 1500);
  }, [section.id]);

  const loadReactions = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const { data } = await supabase().from("message_reactions").select("message_id,user_id,emoji").in("message_id", ids);
    if (!data?.length) return;
    setReactions((prev) => {
      const next = { ...prev };
      for (const r of data as { message_id: string; user_id: string; emoji: string }[]) next[r.message_id] = { ...next[r.message_id], [r.user_id]: r.emoji };
      return next;
    });
  }, []);

  /** Loads the original messages that replies point to, if they are not loaded */
  const loadQuoted = useCallback(async (list: ChatMessage[]) => {
    const have = new Set(listRef.current.map((m) => m.id));
    list.forEach((m) => have.add(m.id));
    const missing = [...new Set(list.map((m) => m.reply_to).filter((id): id is string => Boolean(id) && !have.has(id!)))];
    if (!missing.length) return;
    const { data } = await supabase().from("messages").select("id,body,image_url,user_id,author:profiles!messages_user_id_fkey(name)").in("id", missing);
    if (!data) return;
    setQuoted((prev) => {
      const next = { ...prev };
      for (const q of data as unknown as Quoted[]) next[q.id] = q;
      return next;
    });
  }, []);

  // ---------- first load + live updates ----------
  useEffect(() => {
    const sb = supabase();
    let cancelled = false;

    (async () => {
      const [{ data: read }, { data, error }] = await Promise.all([
        sb.from("chat_reads").select("last_read_at").eq("room_id", section.id).maybeSingle(),
        sb.from("messages").select(`*, author:profiles!messages_user_id_fkey(${AUTHOR_COLS})`).eq("section_id", section.id).order("created_at", { ascending: false }).limit(PAGE),
      ]);
      if (cancelled) return;
      if (error) setError(errorText(error));
      const list = ((data as ChatMessage[]) ?? []).reverse();
      list.forEach((m) => m.author && authors.current.set(m.user_id, m.author));
      const lastRead = (read as { last_read_at: string } | null)?.last_read_at;
      const firstUnread = lastRead ? list.find((m) => m.user_id !== me && m.created_at > lastRead) : undefined;
      setUnreadFrom(firstUnread?.id ?? null);
      setHasMore(list.length === PAGE);
      setMessages(list);
      loadReactions(list.map((m) => m.id));
      loadQuoted(list);
      markRead(section.id).catch(() => {});
      if (firstUnread) setTimeout(() => document.getElementById("unread-divider")?.scrollIntoView({ block: "center" }), 50);
    })();

    const ch = sb.channel(`room:${section.id}`, { config: { presence: { key: me }, broadcast: { self: false } } });
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `section_id=eq.${section.id}` }, async (payload) => {
      const m = payload.new as Message;
      if (listRef.current.some((x) => x.id === m.id)) return;
      if (m.user_id === me) {
        // my own message coming back: replace the "sending…" copy
        setMessages((prev) => {
          if (!prev || prev.some((x) => x.id === m.id)) return prev;
          const i = prev.findIndex((x) => x.status === "sending" && x.body === m.body && x.reply_to === m.reply_to);
          if (i === -1) return [...prev, { ...m, author: profile as Author }];
          const copy = [...prev];
          copy[i] = { ...m, author: profile as Author, localImage: prev[i].localImage };
          return copy;
        });
        return;
      }
      const wasAtBottom = atBottom();
      const author = await authorFor(m.user_id);
      setMessages((prev) => (prev && !prev.some((x) => x.id === m.id) ? [...prev, { ...m, author }] : prev));
      if (m.reply_to) loadQuoted([m as ChatMessage]);
      setTyping((t) => {
        if (!(m.user_id in t)) return t;
        const { [m.user_id]: _gone, ...rest } = t;
        return rest;
      });
      if (wasAtBottom) markSoon();
      else setNewBelow((n) => n + 1);
    })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `section_id=eq.${section.id}` }, (payload) => {
        const m = payload.new as Message;
        setMessages((prev) => prev?.map((x) => (x.id === m.id && x.body !== m.body ? { ...x, body: m.body, edited_at: m.edited_at } : x)) ?? prev);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload) => {
        const id = (payload.old as { id?: string }).id;
        if (id && listRef.current.some((x) => x.id === id)) setMessages((prev) => prev?.filter((x) => x.id !== id) ?? prev);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, (payload) => {
        if (payload.eventType === "DELETE") {
          const old = payload.old as { message_id?: string; user_id?: string };
          if (!old.message_id || !old.user_id || !reactionsRef.current[old.message_id]?.[old.user_id]) return;
          setReactions((prev) => {
            const { [old.user_id!]: _gone, ...rest } = prev[old.message_id!] ?? {};
            return { ...prev, [old.message_id!]: rest };
          });
        } else {
          const r = payload.new as { message_id: string; user_id: string; emoji: string };
          if (!listRef.current.some((x) => x.id === r.message_id) || reactionsRef.current[r.message_id]?.[r.user_id] === r.emoji) return;
          setReactions((prev) => ({ ...prev, [r.message_id]: { ...prev[r.message_id], [r.user_id]: r.emoji } }));
        }
      })
      .on("presence", { event: "sync" }, () => setOnline(Object.keys(ch.presenceState()).length))
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const { id, name } = payload as { id: string; name: string };
        if (id === me) return;
        setTyping((t) => (t[id] === name ? t : { ...t, [id]: name }));
        clearTimeout(typingTimers.current.get(id));
        typingTimers.current.set(
          id,
          setTimeout(() => {
            setTyping((t) => {
              const { [id]: _gone, ...rest } = t;
              return rest;
            });
          }, 4000)
        );
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") ch.track({ name: profile?.name ?? "" }).catch(() => {});
      });
    channelRef.current = ch;

    const timers = typingTimers.current;
    const onVisible = () => document.visibilityState === "visible" && atBottom() && markSoon();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      sb.removeChannel(ch);
      channelRef.current = null;
      timers.forEach(clearTimeout);
      document.removeEventListener("visibilitychange", onVisible);
      markRead(section.id).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.id]);

  // load older messages when the top is reached
  useEffect(() => {
    const el = topRef.current;
    const root = scroller.current;
    if (!el || !root || !hasMore) return;
    const io = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting || loadingOlder.current) return;
        const first = listRef.current[0];
        if (!first) return;
        loadingOlder.current = true;
        const { data } = await supabase()
          .from("messages")
          .select(`*, author:profiles!messages_user_id_fkey(${AUTHOR_COLS})`)
          .eq("section_id", section.id)
          .lt("created_at", first.created_at)
          .order("created_at", { ascending: false })
          .limit(PAGE);
        const older = ((data as ChatMessage[]) ?? []).reverse();
        older.forEach((m) => m.author && authors.current.set(m.user_id, m.author));
        setHasMore(older.length === PAGE);
        setMessages((prev) => [...older.filter((m) => !prev?.some((x) => x.id === m.id)), ...(prev ?? [])]);
        loadReactions(older.map((m) => m.id));
        loadQuoted(older);
        loadingOlder.current = false;
      },
      { root, rootMargin: "400px 0px 0px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, section.id, loadReactions, loadQuoted, messages === null]); // eslint-disable-line react-hooks/exhaustive-deps

  function onScroll() {
    const far = scroller.current ? scroller.current.scrollTop < -300 : false;
    setFarFromBottom((v) => (v === far ? v : far));
    if (atBottom()) {
      setNewBelow((n) => {
        if (n) markSoon();
        return 0;
      });
    }
  }

  // ---------- sending ----------
  const deliver = useCallback(
    async (draft: ChatMessage) => {
      try {
        let image_url = draft.image_url;
        const file = files.current.get(draft.id);
        if (file && !image_url) {
          image_url = await uploadChatPhoto(me, file);
          setMessages((prev) => prev?.map((x) => (x.id === draft.id ? { ...x, image_url } : x)) ?? prev);
        }
        const { data, error } = await supabase()
          .from("messages")
          .insert({ section_id: section.id, body: draft.body, reply_to: draft.reply_to, image_url })
          .select("*")
          .single();
        if (error) throw error;
        const saved = data as Message | null;
        if (!saved?.id) throw new Error("The message was not saved. Please try again.");
        files.current.delete(draft.id);
        setMessages((prev) => {
          if (!prev) return prev;
          if (prev.some((x) => x.id === saved.id)) return prev.filter((x) => x.id !== draft.id);
          return prev.map((x) => (x.id === draft.id ? { ...saved, author: profile as Author, localImage: draft.localImage } : x));
        });
        setError(null);
        markSoon();
      } catch (e) {
        setMessages((prev) => prev?.map((x) => (x.id === draft.id ? { ...x, status: "failed" } : x)) ?? prev);
        const msg = errorText(e);
        setError(
          /reply_to|image_url|bucket|schema cache|column/i.test(msg)
            ? "The chat update is not installed yet — the admin needs to run update-chat.sql in Supabase."
            : msg
        );
      }
    },
    [me, section.id, profile, markSoon]
  );

  const send = useCallback(
    (body: string, file?: File, localImage?: string) => {
      const draft: ChatMessage = {
        id: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        section_id: section.id,
        user_id: me,
        body,
        reply_to: replyTo?.id ?? null,
        image_url: null,
        edited_at: null,
        created_at: new Date().toISOString(),
        author: profile as Author,
        status: "sending",
        localImage,
      };
      if (file) files.current.set(draft.id, file);
      setReplyTo(null);
      setMessages((prev) => [...(prev ?? []), draft]);
      requestAnimationFrame(() => scrollToBottom(false));
      deliver(draft);
      if (!saidHi.current) {
        saidHi.current = true;
        olegSay("wink", "Nice one! 💬");
      }
    },
    [me, section.id, profile, replyTo, deliver]
  );

  async function saveEdit(id: string, body: string) {
    setEditing(null);
    setMessages((prev) => prev?.map((x) => (x.id === id ? { ...x, body, edited_at: new Date().toISOString() } : x)) ?? prev);
    const { error } = await supabase().from("messages").update({ body }).eq("id", id);
    if (error) setError(errorText(error));
  }

  const sendTyping = useCallback(() => {
    channelRef.current?.send({ type: "broadcast", event: "typing", payload: { id: me, name: profile?.name ?? "" } }).catch(() => {});
  }, [me, profile?.name]);

  // ---------- message actions (stable functions, so rows don't re-render) ----------
  const react = useCallback(
    async (m: ChatMessage, emoji: string) => {
      setSheetFor(null);
      const current = reactionsRef.current[m.id]?.[me];
      setReactions((prev) => {
        const forMsg = { ...prev[m.id] };
        if (current === emoji) delete forMsg[me];
        else forMsg[me] = emoji;
        return { ...prev, [m.id]: forMsg };
      });
      const t = supabase().from("message_reactions");
      const { error } =
        current === emoji
          ? await t.delete().eq("message_id", m.id).eq("user_id", me)
          : current
            ? await t.update({ emoji }).eq("message_id", m.id).eq("user_id", me)
            : await t.insert({ message_id: m.id, emoji });
      if (error) {
        setError(/message_reactions|schema cache/i.test(error.message) ? "Reactions need the chat update (update-chat.sql)." : errorText(error));
        loadReactions([m.id]);
      }
    },
    [me, loadReactions]
  );

  const actions = useMemo(
    () => ({
      open: (m: ChatMessage) => setSheetFor(m),
      reply: (m: ChatMessage) => {
        setEditing(null);
        setReplyTo(m);
        (document.getElementById("chat-input") as HTMLTextAreaElement | null)?.focus();
      },
      react,
      retry: (m: ChatMessage) => {
        setMessages((prev) => prev?.map((x) => (x.id === m.id ? { ...x, status: "sending" } : x)) ?? prev);
        deliver({ ...m, status: "sending" });
      },
      photo: (url: string) => setViewer(url),
      author: (m: ChatMessage) => m.author && setPlayer(m.author),
      jump: (id: string) => {
        const el = document.getElementById(`msg-${id}`);
        if (!el) return toast("That message is further up — scroll to see it");
        el.scrollIntoView({ block: "center", behavior: "smooth" });
        el.classList.remove("msg-flash");
        void el.offsetWidth;
        el.classList.add("msg-flash");
      },
    }),
    [react, deliver]
  );

  async function remove(m: ChatMessage) {
    setSheetFor(null);
    if (m.status) {
      files.current.delete(m.id);
      setMessages((prev) => prev?.filter((x) => x.id !== m.id) ?? prev);
      return;
    }
    if (!confirm(m.user_id === me ? "Delete this message for everyone?" : "Delete this message as admin?")) return;
    const { error } = await supabase().from("messages").delete().eq("id", m.id);
    if (error) return alert(errorText(error));
    setMessages((prev) => prev?.filter((x) => x.id !== m.id) ?? prev);
    if (m.user_id === me) removeChatPhoto(m.image_url).catch(() => {});
  }

  const byId = useMemo(() => new Map((messages ?? []).map((m) => [m.id, m])), [messages]);

  // ---------- render ----------
  const typingNames = Object.values(typing);
  const status = typingNames.length
    ? typingNames.length === 1
      ? `${typingNames[0]} is typing…`
      : `${typingNames.length} players are typing…`
    : online > 1
      ? `${online} online`
      : section.country ?? "Group chat";

  return (
    <div
      data-tm
      className="chat-bg fixed inset-x-0 top-0 z-30 flex flex-col"
      style={{ height: viewport ? viewport.h : "100dvh", transform: viewport?.top ? `translateY(${viewport.top}px)` : undefined }}
    >
      {/* header */}
      <header className="shrink-0 border-b border-gray-200 bg-white pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-xl items-center gap-2 px-2">
          <Link href={`/place/${section.id}`} className="flex h-10 w-9 items-center justify-center text-3xl leading-none text-court-700" aria-label="Back">
            ‹
          </Link>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-court-50 text-2xl">{section.flag || "🎾"}</span>
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold leading-tight">{section.name}</div>
            <div className={`truncate text-xs ${typingNames.length || online > 1 ? "text-court-600" : "text-gray-500"}`}>{status}</div>
          </div>
          <Link href={`/place/${section.id}`} className="rounded-full px-3 py-1.5 text-sm font-medium text-court-700 hover:bg-court-50">
            📋 Board
          </Link>
        </div>
      </header>

      {/* messages: column-reverse keeps the newest at the bottom without jumping */}
      <div ref={scroller} onScroll={onScroll} className="flex min-h-0 flex-1 flex-col-reverse overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-xl px-2 pt-2 pb-3">
          <div ref={topRef} />
          {hasMore && <div className="py-3 text-center text-xs text-gray-500">Loading earlier messages…</div>}
          {error && <div className="mx-2 mb-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">{error}</div>}

          {messages === null ? (
            <Spinner />
          ) : messages.length === 0 ? (
            <div className="py-10">
              <Oleg phrases={["No messages yet — be the first! 👋", ...chatPhrases]} size={72} />
            </div>
          ) : (
            messages.map((m, i) => {
              const prev = messages[i - 1];
              const next = messages[i + 1];
              const day = dayLabel(m.created_at);
              const newDay = !prev || dayLabel(prev.created_at) !== day;
              const close = (a?: ChatMessage, b?: ChatMessage) =>
                a && b && a.user_id === b.user_id && Math.abs(new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) < 5 * 60_000 && dayLabel(a.created_at) === dayLabel(b.created_at);
              return (
                <Fragment key={m.id}>
                  {newDay && (
                    <div className="my-3 flex justify-center">
                      <span className="rounded-lg bg-white/90 px-3 py-1 text-xs font-medium text-gray-600 shadow-sm">{day}</span>
                    </div>
                  )}
                  {m.id === unreadFrom && (
                    <div id="unread-divider" className="my-3 bg-white/70 py-1 text-center text-xs font-semibold text-court-700">
                      Unread messages
                    </div>
                  )}
                  <MessageRow
                    m={m}
                    mine={m.user_id === me}
                    first={!close(prev, m) || m.id === unreadFrom}
                    last={!close(m, next) || next?.id === unreadFrom}
                    quote={m.reply_to ? (byId.get(m.reply_to) ?? quoted[m.reply_to] ?? null) : null}
                    reactions={reactions[m.id]}
                    me={me}
                    headband={oleg.headband}
                    actions={actions}
                  />
                </Fragment>
              );
            })
          )}
        </div>
      </div>

      {/* "↓" button with the number of new messages */}
      {(farFromBottom || newBelow > 0) && (
        <div className="pointer-events-none relative mx-auto w-full max-w-xl">
          <button
            type="button"
            onClick={() => scrollToBottom()}
            className="pointer-events-auto absolute right-3 bottom-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl text-gray-600 shadow-lg ring-1 ring-gray-200"
            aria-label="Scroll to the newest messages"
          >
            ↓
            {newBelow > 0 && (
              <span className="absolute -top-2 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-court-600 px-1 text-[11px] font-bold text-white">
                {newBelow}
              </span>
            )}
          </button>
        </div>
      )}

      <Composer
        replyTo={replyTo}
        editing={editing}
        me={me}
        headband={oleg.headband}
        bottomInset={overlay}
        keyboardOpen={Boolean(viewport && typeof window !== "undefined" && viewport.h < window.innerHeight - 120)}
        onCancel={() => {
          setReplyTo(null);
          setEditing(null);
        }}
        onSend={send}
        onSaveEdit={saveEdit}
        onTyping={sendTyping}
      />

      {sheetFor && (
        <MessageSheet
          message={sheetFor}
          mine={sheetFor.user_id === me}
          isAdmin={isAdmin}
          myReaction={reactions[sheetFor.id]?.[me]}
          placeName={section.name}
          onClose={() => setSheetFor(null)}
          onReact={(e) => react(sheetFor, e)}
          onReply={() => {
            setSheetFor(null);
            actions.reply(sheetFor);
          }}
          onEdit={() => {
            setSheetFor(null);
            setReplyTo(null);
            setEditing(sheetFor);
          }}
          onDelete={() => remove(sheetFor)}
        />
      )}
      {player && <PlayerSheet player={player} onClose={() => setPlayer(null)} message={`Hi ${player.name}! I'm writing from the TourMate chat (${section.name}).`} />}
      {viewer && <PhotoViewer url={viewer} onClose={() => setViewer(null)} />}
    </div>
  );
}

// =====================================================================
// Input panel: has its own state, so typing never re-draws the messages
// =====================================================================
function Composer({
  replyTo,
  editing,
  me,
  headband,
  bottomInset,
  keyboardOpen,
  onCancel,
  onSend,
  onSaveEdit,
  onTyping,
}: {
  replyTo: ChatMessage | null;
  editing: ChatMessage | null;
  me: string;
  headband: string;
  bottomInset: number;
  keyboardOpen: boolean;
  onCancel: () => void;
  onSend: (body: string, file?: File, localImage?: string) => void;
  onSaveEdit: (id: string, body: string) => void;
  onTyping: () => void;
}) {
  const [text, setText] = useState("");
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [stickers, setStickers] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const lastTyping = useRef(0);

  useEffect(() => {
    if (editing) {
      setText(editing.body);
      setPhoto(null);
      setStickers(false);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [editing]);

  // grow the text box with the text (up to ~5 lines)
  useEffect(() => {
    const ta = inputRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 128)}px`;
  }, [text]);

  function change(v: string) {
    setText(v);
    const now = Date.now();
    if (v && now - lastTyping.current > 3000) {
      lastTyping.current = now;
      onTyping();
    }
  }

  function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (editing) {
      if (body && body !== editing.body) onSaveEdit(editing.id, body);
      else onCancel();
      setText("");
      return;
    }
    if (!body && !photo) return;
    onSend(body, photo?.file, photo?.url);
    setText("");
    setPhoto(null);
    inputRef.current?.focus();
  }

  function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return alert("Please choose a photo.");
    setPhoto({ file, url: URL.createObjectURL(file) });
    setStickers(false);
  }

  const canSend = Boolean(text.trim() || photo);
  const bar = editing ?? replyTo;

  return (
    <form
      onSubmit={submit}
      className="shrink-0 border-t border-gray-200 bg-[#f6f7f6]"
      style={{ paddingBottom: keyboardOpen ? 0 : `max(env(safe-area-inset-bottom), ${bottomInset}px)` }}
    >
      <div className="mx-auto max-w-xl">
        {bar && (
          <div className="flex items-center gap-2 px-3 pt-2">
            <div className="min-w-0 flex-1 rounded-lg border-l-4 border-court-500 bg-white px-3 py-1.5 text-sm">
              <div className="font-semibold text-court-700">
                {editing ? "Edit message" : `Reply to ${bar.user_id === me ? "yourself" : bar.author?.name ?? "Player"}`}
              </div>
              <div className="truncate text-gray-600">{previewText(bar)}</div>
            </div>
            <button
              type="button"
              className="flex h-9 w-9 items-center justify-center rounded-full text-2xl text-gray-400 hover:bg-gray-200"
              onClick={() => {
                if (editing) setText("");
                onCancel();
              }}
              aria-label="Cancel"
            >
              ×
            </button>
          </div>
        )}

        {photo && (
          <div className="flex items-center gap-3 px-3 pt-2">
            <img src={photo.url} alt="" className="h-16 w-16 rounded-lg object-cover" />
            <span className="flex-1 text-sm text-gray-600">Add a caption or just send</span>
            <button type="button" className="flex h-9 w-9 items-center justify-center rounded-full text-2xl text-gray-400" onClick={() => setPhoto(null)} aria-label="Remove photo">
              ×
            </button>
          </div>
        )}

        {stickers && (
          <div className="grid grid-cols-5 gap-1 px-3 pt-2 sm:grid-cols-9">
            {OLEG_MOODS.map((mood) => (
              <button
                key={mood}
                type="button"
                onClick={() => {
                  setStickers(false);
                  onSend(stickerCode(mood));
                }}
                className="flex items-center justify-center rounded-xl py-1 hover:bg-white active:scale-95"
                aria-label={`Send Oleg sticker: ${mood}`}
              >
                <OlegSvg size={46} mood={mood} headband={headband} ring={false} />
              </button>
            ))}
          </div>
        )}

        <div className="flex items-end gap-2 px-2 py-2">
          <div className="flex min-h-11 flex-1 items-end rounded-3xl bg-white shadow-sm ring-1 ring-gray-200 focus-within:ring-court-400">
            {!editing && (
              <button
                type="button"
                onClick={() => setStickers((v) => !v)}
                className={`flex h-11 w-11 shrink-0 items-center justify-center text-2xl ${stickers ? "opacity-100" : "opacity-80"}`}
                aria-label="Oleg stickers"
              >
                {stickers ? "⌨️" : "🥑"}
              </button>
            )}
            <textarea
              id="chat-input"
              ref={inputRef}
              className={`max-h-32 min-h-11 flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-snug outline-none ${editing ? "pl-4" : ""}`}
              rows={1}
              placeholder={photo ? "Caption…" : "Message"}
              value={text}
              maxLength={2000}
              enterKeyHint="send"
              onFocus={() => setStickers(false)}
              onChange={(e) => change(e.target.value)}
              onPaste={(e) => {
                const f = [...e.clipboardData.files].find((x) => x.type.startsWith("image/"));
                if (f) {
                  e.preventDefault();
                  pickPhoto(f);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !("ontouchstart" in window)) {
                  e.preventDefault();
                  submit();
                }
              }}
            />
            {!editing && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="flex h-11 w-11 shrink-0 items-center justify-center text-gray-500"
                aria-label="Send a photo"
              >
                <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                pickPhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </div>
          <button
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition active:scale-90 ${canSend ? "bg-court-600" : "bg-court-600/40"}`}
            disabled={!canSend}
            onMouseDown={(e) => e.preventDefault() /* keep the keyboard open */}
            aria-label={editing ? "Save" : "Send"}
          >
            {editing ? (
              <span className="text-xl">✓</span>
            ) : (
              <svg viewBox="0 0 24 24" className="ml-0.5 h-5 w-5" fill="currentColor">
                <path d="M3.4 20.4 21 12 3.4 3.6 3.4 10.2 15 12 3.4 13.8z" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </form>
  );
}

// =====================================================================
// One message (memoized: only re-draws when this message changes)
// =====================================================================
type RowActions = {
  open: (m: ChatMessage) => void;
  reply: (m: ChatMessage) => void;
  react: (m: ChatMessage, emoji: string) => void;
  retry: (m: ChatMessage) => void;
  photo: (url: string) => void;
  author: (m: ChatMessage) => void;
  jump: (id: string) => void;
};

const MessageRow = memo(function MessageRow({
  m,
  mine,
  first,
  last,
  quote,
  reactions,
  me,
  headband,
  actions,
}: {
  m: ChatMessage;
  mine: boolean;
  first: boolean;
  last: boolean;
  quote: Quoted | null;
  reactions?: Record<string, string>;
  me: string;
  headband: string;
  actions: RowActions;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number; dx: number; lock: "h" | "v" | null } | null>(null);
  const sticker = parseSticker(m.body);
  const name = m.author?.name ?? "Player";
  const img = m.localImage ?? m.image_url;

  const counts = new Map<string, { n: number; mineToo: boolean }>();
  for (const [uid, e] of Object.entries(reactions ?? {})) {
    const c = counts.get(e) ?? { n: 0, mineToo: false };
    counts.set(e, { n: c.n + 1, mineToo: c.mineToo || uid === me });
  }

  const metaInner = (
    <>
      {m.edited_at && <span>edited</span>}
      <span>{hhmm(m.created_at)}</span>
      {mine && <span className={m.status === "failed" ? "text-red-600" : "text-court-600"}>{m.status === "sending" ? "🕓" : m.status === "failed" ? "!" : "✓"}</span>}
    </>
  );

  // swipe right to reply — moves the row directly (no re-render while dragging)
  const setX = (x: number) => {
    const el = rowRef.current;
    if (!el) return;
    el.style.transition = x ? "none" : "transform 0.15s";
    el.style.transform = x ? `translateX(${x}px)` : "";
  };

  return (
    <div
      id={`msg-${m.id}`}
      ref={rowRef}
      className={`flex items-end gap-1.5 ${mine ? "justify-end" : ""} ${first ? "mt-2" : "mt-0.5"}`}
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, dx: 0, lock: null })}
      onTouchMove={(e) => {
        const t = touch.current;
        if (!t || m.status) return;
        const dx = e.touches[0].clientX - t.x;
        const dy = e.touches[0].clientY - t.y;
        if (!t.lock && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) t.lock = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
        if (t.lock !== "h") return;
        t.dx = Math.max(0, Math.min(dx, 80));
        setX(t.dx);
      }}
      onTouchEnd={() => {
        const t = touch.current;
        if (t && t.dx > 55) {
          navigator.vibrate?.(15);
          actions.reply(m);
        }
        setX(0);
      }}
    >
      {!mine && (
        <button type="button" className="w-8 shrink-0" onClick={() => actions.author(m)} aria-label={`${name}'s profile`}>
          {last && <Avatar name={name} url={m.author?.avatar_url} size={32} />}
        </button>
      )}

      <div className={`flex max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => {
            if (touch.current?.lock === "h") return;
            if ((e.target as HTMLElement).closest("a,[data-noopen]")) return;
            actions.open(m);
          }}
          onDoubleClick={() => !m.status && actions.react(m, "❤️")}
          className={
            sticker
              ? "cursor-pointer select-none"
              : `cursor-pointer overflow-hidden text-left text-[15.5px] leading-snug text-gray-900 shadow-[0_1px_0.5px_rgba(0,0,0,0.13)] ${
                  mine ? "bg-[#d9fdd3]" : "bg-white"
                } rounded-2xl ${img ? "p-1" : "px-2.5 py-1.5"} ${last ? (mine ? "rounded-br-[5px]" : "rounded-bl-[5px]") : ""} ${
                  m.status === "failed" ? "ring-1 ring-red-300" : ""
                }`
          }
        >
          {!mine && first && !sticker && (
            <div
              data-noopen
              onClick={() => actions.author(m)}
              className={`cursor-pointer truncate text-[13px] font-semibold ${nameColor(m.user_id)} ${img ? "px-1.5 pt-0.5 pb-1" : ""}`}
            >
              {name}
              {m.author?.country && <span className="font-normal text-gray-400"> · {m.author.country}</span>}
            </div>
          )}

          {quote && (
            <div
              data-noopen
              onClick={() => actions.jump(quote.id)}
              className={`mb-1 cursor-pointer rounded-md border-l-4 border-court-500 px-2 py-1 text-[13px] ${mine ? "bg-[#c4ecbd]" : "bg-gray-100"}`}
            >
              <div className="truncate font-semibold text-court-700">{quote.user_id === me ? "You" : quote.author?.name ?? "Player"}</div>
              <div className="line-clamp-2 text-gray-600">{previewText(quote)}</div>
            </div>
          )}

          {sticker ? (
            <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
              <OlegSvg size={100} mood={sticker} headband={headband} ring={false} />
              <span className="inline-flex items-center gap-1 rounded-full bg-black/25 px-2 py-0.5 text-[11px] text-white">{metaInner}</span>
            </div>
          ) : (
            <>
              {img && (
                <div className="relative" data-noopen onClick={() => !m.status && actions.photo(img)}>
                  <img src={img} alt="Photo" loading="lazy" className="h-64 w-64 max-w-full cursor-zoom-in rounded-xl bg-gray-200 object-cover" />
                  {m.status === "sending" && (
                    <div className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/30">
                      <div className="h-8 w-8 animate-spin rounded-full border-4 border-white/40 border-t-white" />
                    </div>
                  )}
                  {!m.body.trim() && (
                    <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-full bg-black/40 px-2 py-0.5 text-[11px] text-white">{metaInner}</span>
                  )}
                </div>
              )}
              {m.body.trim() && (
                <div className={`break-words whitespace-pre-wrap ${img ? "px-1.5 pt-1 pb-0.5" : ""}`}>
                  <Linkified text={m.body} />
                  <span className="relative top-1 float-right ml-2 inline-flex items-center gap-1 text-[11px] text-gray-500">{metaInner}</span>
                </div>
              )}
            </>
          )}
        </div>

        {m.status === "failed" && (
          <button type="button" onClick={() => actions.retry(m)} className="mt-0.5 px-1 text-xs font-semibold text-red-600">
            Not sent · Tap to retry
          </button>
        )}

        {counts.size > 0 && (
          <div className={`-mt-1.5 flex flex-wrap gap-1 ${mine ? "justify-end pr-2" : "pl-2"}`}>
            {[...counts.entries()].map(([e, c]) => (
              <button
                key={e}
                type="button"
                onClick={() => actions.react(m, e)}
                className={`relative flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[13px] shadow-sm ring-1 ${
                  c.mineToo ? "bg-court-50 ring-court-300" : "bg-white ring-gray-200"
                }`}
              >
                {e}
                {c.n > 1 && <span className="text-xs font-semibold text-gray-600">{c.n}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

/** Text with clickable links */
function Linkified({ text }: { text: string }) {
  const parts = text.split(/(https?:\/\/[^\s]+|www\.[^\s]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <a key={i} href={p.startsWith("http") ? p : `https://${p}`} target="_blank" rel="noopener noreferrer" className="text-sky-700 underline">
            {p}
          </a>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        )
      )}
    </>
  );
}
