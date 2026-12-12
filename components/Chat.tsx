"use client";

import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import {
  type ChatMessage,
  type Room,
  dayLabel,
  hhmm,
  markRead,
  nameColor,
  openDm,
  previewText,
  removeChatPhoto,
  roomColumn,
  toast,
  uploadChatPhoto,
} from "@/lib/chat";
import { AUTHOR_COLS, type Author, type Message } from "@/lib/types";
import { OLEG_MOODS, chatPhrases, olegSay, parseSticker, stickerCode } from "@/lib/oleg";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { MessageSheet } from "./MessageSheet";
import { Oleg, OlegSvg, useOlegSettings } from "./Oleg";
import { PhotoViewer } from "./PhotoViewer";
import { PlayerSheet } from "./PlayerSheet";
import { ErrorBox, Spinner, errorText } from "./ui";

const PAGE = 40;
type Reactions = Record<string, Record<string, string>>; // message id -> player id -> emoji
type Quoted = Pick<Message, "id" | "body" | "image_url" | "user_id"> & { author?: { name: string } | null };

export type ChatStatus = { online: string[]; typing: string[] };

/**
 * Messenger-style chat for a place or a private chat:
 * replies, reactions, photos, editing, stickers, "typing…", unread mark,
 * date separators and live updates via Supabase Realtime.
 */
export function Chat({ room, aboveNav = true, onStatus }: { room: Room; aboveNav?: boolean; onStatus?: (s: ChatStatus) => void }) {
  const router = useRouter();
  const { userId, profile } = useAuth();
  const me = userId!;
  const isAdmin = Boolean(profile?.is_admin);
  const isDm = room.kind === "dm";
  const col = roomColumn(room);
  const oleg = useOlegSettings();

  const [messages, setMessages] = useState<ChatMessage[] | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [reactions, setReactions] = useState<Reactions>({});
  const [quoted, setQuoted] = useState<Record<string, Quoted>>({});
  const [unreadFrom, setUnreadFrom] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [photo, setPhoto] = useState<{ file: File; url: string } | null>(null);
  const [stickers, setStickers] = useState(false);

  const [sheetFor, setSheetFor] = useState<ChatMessage | null>(null);
  const [player, setPlayer] = useState<Author | null>(null);
  const [viewer, setViewer] = useState<string | null>(null);

  const [online, setOnline] = useState<string[]>([]);
  const [typing, setTyping] = useState<Record<string, string>>({}); // player id -> name
  const [atBottom, setAtBottom] = useState(true);
  const [newBelow, setNewBelow] = useState(0);
  const [composerH, setComposerH] = useState(64);

  const authors = useRef(new Map<string, Author>());
  const listRef = useRef<ChatMessage[]>([]);
  const atBottomRef = useRef(true);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastTypingSent = useRef(0);
  const typingTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const files = useRef(new Map<string, File>()); // photos of unsent messages, for "retry"
  const prepend = useRef<{ h: number; y: number } | null>(null);
  const firstScrollDone = useRef(false);
  const loadingOlder = useRef(false);
  const saidHi = useRef(false);
  const composerRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const markTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  listRef.current = messages ?? [];

  // ---------- helpers ----------
  const authorFor = useCallback(async (id: string) => {
    const cached = authors.current.get(id);
    if (cached) return cached;
    const { data } = await supabase().from("profiles").select(AUTHOR_COLS).eq("id", id).maybeSingle();
    if (data) authors.current.set(id, data as Author);
    return (data as Author) ?? null;
  }, []);

  const scrollToBottom = (smooth = false) =>
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: smooth ? "smooth" : "auto" });

  const markSoon = useCallback(() => {
    if (markTimer.current) return;
    markTimer.current = setTimeout(() => {
      markTimer.current = null;
      if (document.visibilityState === "visible") markRead(room.id).catch(() => {});
    }, 1500);
  }, [room.id]);

  const loadReactions = useCallback(async (ids: string[]) => {
    if (!ids.length) return;
    const { data } = await supabase().from("message_reactions").select("message_id,user_id,emoji").in("message_id", ids);
    if (!data) return;
    setReactions((prev) => {
      const next = { ...prev };
      for (const r of data as { message_id: string; user_id: string; emoji: string }[]) next[r.message_id] = { ...next[r.message_id], [r.user_id]: r.emoji };
      return next;
    });
  }, []);

  /** Loads the original messages that some replies point to, if they are not on screen */
  const loadQuoted = useCallback(async (list: ChatMessage[]) => {
    const have = new Set(listRef.current.map((m) => m.id));
    list.forEach((m) => have.add(m.id));
    const missing = [...new Set(list.map((m) => m.reply_to).filter((id): id is string => Boolean(id) && !have.has(id!)))];
    if (!missing.length) return;
    const { data } = await supabase().from("messages").select("id,body,image_url,user_id,author:profiles(name)").in("id", missing);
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
    firstScrollDone.current = false;

    (async () => {
      const [{ data: read }, { data, error }] = await Promise.all([
        sb.from("chat_reads").select("last_read_at").eq("room_id", room.id).maybeSingle(),
        sb.from("messages").select(`*, author:profiles(${AUTHOR_COLS})`).eq(col, room.id).order("created_at", { ascending: false }).limit(PAGE),
      ]);
      if (cancelled) return;
      if (error) setError(errorText(error));
      const list = ((data as ChatMessage[]) ?? []).reverse();
      list.forEach((m) => m.author && authors.current.set(m.user_id, m.author));
      const lastRead = (read as { last_read_at: string } | null)?.last_read_at ?? (isDm ? "1970-01-01" : null);
      const firstUnread = lastRead ? list.find((m) => m.user_id !== me && m.created_at > lastRead) : undefined;
      setUnreadFrom(firstUnread?.id ?? null);
      setHasMore(list.length === PAGE);
      setMessages(list);
      loadReactions(list.map((m) => m.id));
      loadQuoted(list);
      markRead(room.id).catch(() => {});
    })();

    const ch = sb.channel(`room:${room.id}`, { config: { presence: { key: me }, broadcast: { self: false } } });
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `${col}=eq.${room.id}` }, async (payload) => {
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
      const author = await authorFor(m.user_id);
      setMessages((prev) => (prev && !prev.some((x) => x.id === m.id) ? [...prev, { ...m, author }] : prev));
      if (m.reply_to) loadQuoted([m as ChatMessage]);
      setTyping((t) => {
        if (!(m.user_id in t)) return t;
        const { [m.user_id]: _gone, ...rest } = t;
        return rest;
      });
      if (atBottomRef.current) markSoon();
      else setNewBelow((n) => n + 1);
    })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `${col}=eq.${room.id}` }, (payload) => {
        const m = payload.new as Message;
        setMessages((prev) => prev?.map((x) => (x.id === m.id ? { ...x, body: m.body, edited_at: m.edited_at } : x)) ?? prev);
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "messages" }, (payload) => {
        const id = (payload.old as { id?: string }).id;
        if (id) setMessages((prev) => prev?.filter((x) => x.id !== id) ?? prev);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "message_reactions" }, (payload) => {
        if (payload.eventType === "DELETE") {
          const old = payload.old as { message_id?: string; user_id?: string };
          if (!old.message_id || !old.user_id) return;
          setReactions((prev) => {
            if (!prev[old.message_id!]?.[old.user_id!]) return prev;
            const { [old.user_id!]: _gone, ...rest } = prev[old.message_id!];
            return { ...prev, [old.message_id!]: rest };
          });
        } else {
          const r = payload.new as { message_id: string; user_id: string; emoji: string };
          if (!listRef.current.some((x) => x.id === r.message_id)) return;
          setReactions((prev) => ({ ...prev, [r.message_id]: { ...prev[r.message_id], [r.user_id]: r.emoji } }));
        }
      })
      .on("presence", { event: "sync" }, () => setOnline(Object.keys(ch.presenceState())))
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const { id, name } = payload as { id: string; name: string };
        if (id === me) return;
        setTyping((t) => ({ ...t, [id]: name }));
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
    return () => {
      cancelled = true;
      sb.removeChannel(ch);
      channelRef.current = null;
      timers.forEach(clearTimeout);
      markRead(room.id).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [room.id, col]);

  // tell the page who is online / typing (for the private chat header)
  useEffect(() => {
    onStatus?.({ online: online.filter((id) => id !== me), typing: Object.keys(typing) });
  }, [online, typing, onStatus, me]);

  // mark as read when coming back to the app
  useEffect(() => {
    const onVisible = () => document.visibilityState === "visible" && atBottomRef.current && markSoon();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [markSoon]);

  // ---------- scrolling ----------
  useEffect(() => {
    const onScroll = () => {
      const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 150;
      atBottomRef.current = bottom;
      setAtBottom(bottom);
      if (bottom) setNewBelow((n) => (n ? (markSoon(), 0) : 0));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [markSoon]);

  const lastId = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (!messages) return;
    if (prepend.current) {
      // older messages were added on top: keep the same place on screen
      const { h, y } = prepend.current;
      prepend.current = null;
      window.scrollTo({ top: y + document.documentElement.scrollHeight - h });
    } else if (!firstScrollDone.current) {
      firstScrollDone.current = true;
      const divider = document.getElementById("unread-divider");
      if (divider) {
        divider.scrollIntoView({ block: "start" });
        window.scrollBy(0, -140);
      } else scrollToBottom();
    } else {
      const last = messages[messages.length - 1];
      const key = last ? `${last.id}:${last.status ?? ""}` : null;
      if (last && key !== lastId.current && (atBottomRef.current || last.user_id === me)) scrollToBottom(last.user_id !== me);
    }
    const tail = messages[messages.length - 1];
    lastId.current = tail ? `${tail.id}:${tail.status ?? ""}` : null;
  }, [messages, me]);

  // load older messages when the top is reached
  useEffect(() => {
    const el = topRef.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting || loadingOlder.current || !firstScrollDone.current) return;
      const first = listRef.current[0];
      if (!first) return;
      loadingOlder.current = true;
      const { data } = await supabase()
        .from("messages")
        .select(`*, author:profiles(${AUTHOR_COLS})`)
        .eq(col, room.id)
        .lt("created_at", first.created_at)
        .order("created_at", { ascending: false })
        .limit(PAGE);
      const older = ((data as ChatMessage[]) ?? []).reverse();
      older.forEach((m) => m.author && authors.current.set(m.user_id, m.author));
      prepend.current = { h: document.documentElement.scrollHeight, y: window.scrollY };
      setHasMore(older.length === PAGE);
      setMessages((prev) => [...older.filter((m) => !prev?.some((x) => x.id === m.id)), ...(prev ?? [])]);
      loadReactions(older.map((m) => m.id));
      loadQuoted(older);
      loadingOlder.current = false;
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, col, room.id, loadReactions, loadQuoted, messages === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // the input panel changes height (reply bar, photo, stickers) — keep space for it
  useEffect(() => {
    const el = composerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setComposerH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, [messages === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // grow the text box with the text (up to ~5 lines)
  useLayoutEffect(() => {
    const ta = inputRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 128)}px`;
  }, [text]);

  // ---------- sending ----------
  function onType(v: string) {
    setText(v);
    const now = Date.now();
    if (v && now - lastTypingSent.current > 2500 && channelRef.current) {
      lastTypingSent.current = now;
      channelRef.current.send({ type: "broadcast", event: "typing", payload: { id: me, name: profile?.name ?? "" } }).catch(() => {});
    }
  }

  async function deliver(draft: ChatMessage) {
    try {
      let image_url = draft.image_url;
      const file = files.current.get(draft.id);
      if (file && !image_url) {
        image_url = await uploadChatPhoto(me, file);
        setMessages((prev) => prev?.map((x) => (x.id === draft.id ? { ...x, image_url } : x)) ?? prev);
      }
      const { data, error } = await supabase()
        .from("messages")
        .insert({ [col]: room.id, body: draft.body, reply_to: draft.reply_to, image_url })
        .select("*")
        .single();
      if (error) throw error;
      files.current.delete(draft.id);
      const saved = data as Message | null;
      if (!saved?.id) throw new Error("The message was not saved. Please try again.");
      setMessages((prev) => {
        if (!prev) return prev;
        if (prev.some((x) => x.id === saved.id)) return prev.filter((x) => x.id !== draft.id);
        return prev.map((x) => (x.id === draft.id ? { ...saved, author: profile as Author, localImage: draft.localImage } : x));
      });
      markSoon();
    } catch (e) {
      setMessages((prev) => prev?.map((x) => (x.id === draft.id ? { ...x, status: "failed" } : x)) ?? prev);
      const msg = errorText(e);
      setError(
        /chat_reads|thread_id|reply_to|image_url|bucket|schema cache/i.test(msg)
          ? "The chat update is not installed yet — the admin needs to run update-chat.sql in Supabase."
          : msg
      );
    }
  }

  function queue(body: string, file?: File, localImage?: string) {
    const draft: ChatMessage = {
      id: `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      section_id: room.kind === "section" ? room.id : null,
      thread_id: room.kind === "dm" ? room.id : null,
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
    setError(null);
    setReplyTo(null);
    atBottomRef.current = true;
    setMessages((prev) => [...(prev ?? []), draft]);
    deliver(draft);
    if (!saidHi.current) {
      saidHi.current = true;
      olegSay("wink", isDm ? "Private chat — just you two 🤫" : "Nice one! 💬");
    }
  }

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    const body = text.trim();
    if (editing) {
      if (!body || body === editing.body) return cancelEdit();
      const id = editing.id;
      cancelEdit();
      setMessages((prev) => prev?.map((x) => (x.id === id ? { ...x, body, edited_at: new Date().toISOString() } : x)) ?? prev);
      const { error } = await supabase().from("messages").update({ body }).eq("id", id);
      if (error) setError(errorText(error));
      return;
    }
    if (!body && !photo) return;
    queue(body, photo?.file, photo?.url);
    setText("");
    setPhoto(null);
    inputRef.current?.focus();
  }

  function retry(m: ChatMessage) {
    setMessages((prev) => prev?.map((x) => (x.id === m.id ? { ...x, status: "sending" } : x)) ?? prev);
    deliver({ ...m, status: "sending" });
  }

  function cancelEdit() {
    setEditing(null);
    setText("");
  }

  function pickPhoto(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) return alert("Please choose a photo.");
    setPhoto({ file, url: URL.createObjectURL(file) });
    setStickers(false);
    inputRef.current?.focus();
  }

  // ---------- actions from the message menu ----------
  async function react(m: ChatMessage, emoji: string) {
    setSheetFor(null);
    const current = reactions[m.id]?.[me];
    const sb = supabase().from("message_reactions");
    setReactions((prev) => {
      const forMsg = { ...prev[m.id] };
      if (current === emoji) delete forMsg[me];
      else forMsg[me] = emoji;
      return { ...prev, [m.id]: forMsg };
    });
    const { error } =
      current === emoji
        ? await sb.delete().eq("message_id", m.id).eq("user_id", me)
        : current
          ? await sb.update({ emoji }).eq("message_id", m.id).eq("user_id", me)
          : await sb.insert({ message_id: m.id, emoji });
    if (error) {
      setError(/message_reactions|schema cache/i.test(error.message) ? "Reactions need the chat update (update-chat.sql)." : errorText(error));
      loadReactions([m.id]);
    }
  }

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

  function startReply(m: ChatMessage) {
    setSheetFor(null);
    setEditing(null);
    setReplyTo(m);
    inputRef.current?.focus();
  }

  function startEdit(m: ChatMessage) {
    setSheetFor(null);
    setReplyTo(null);
    setPhoto(null);
    setEditing(m);
    setText(m.body);
    setTimeout(() => inputRef.current?.focus(), 50);
  }

  function jumpTo(id: string) {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return toast("That message is further up — scroll to see it");
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.remove("msg-flash");
    void el.offsetWidth;
    el.classList.add("msg-flash");
  }

  const quoteFor = (id: string | null): Quoted | null => {
    if (!id) return null;
    const m = listRef.current.find((x) => x.id === id);
    if (m) return { ...m, author: m.author ?? null };
    return quoted[id] ?? null;
  };

  // ---------- render ----------
  if (messages === null) return <Spinner />;

  const typingNames = Object.values(typing);
  const othersOnline = online.filter((id) => id !== me).length;
  const bottomGap = aboveNav ? "calc(4rem + env(safe-area-inset-bottom))" : "0px";

  return (
    <div className="chat-bg -mx-4 -mb-28 min-h-[70vh] px-3 pt-2">
      {error && (
        <div className="mb-2">
          <ErrorBox>{error}</ErrorBox>
        </div>
      )}

      <div ref={topRef} />
      {hasMore && <div className="py-3 text-center text-xs text-gray-500">Loading earlier messages…</div>}

      {!isDm && othersOnline > 0 && (
        <div className="mb-2 text-center text-xs text-court-700">
          <span className="rounded-full bg-white/80 px-3 py-1 shadow-sm">🟢 {othersOnline} {othersOnline === 1 ? "player" : "players"} here now</span>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="py-6">
          <Oleg phrases={isDm ? ["Say hi! 👋 Only you two can see this chat.", "Ask about the draw, a taxi or a practice 🎾"] : ["No messages yet — be the first! 👋", ...chatPhrases]} size={72} />
        </div>
      ) : (
        <ul>
          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const next = messages[i + 1];
            const day = dayLabel(m.created_at);
            const newDay = !prev || dayLabel(prev.created_at) !== day;
            const close = (a?: ChatMessage, b?: ChatMessage) =>
              a && b && a.user_id === b.user_id && dayLabel(a.created_at) === dayLabel(b.created_at) &&
              Math.abs(new Date(b.created_at).getTime() - new Date(a.created_at).getTime()) < 5 * 60_000;
            const first = !close(prev, m) || m.id === unreadFrom;
            const last = !close(m, next) || next?.id === unreadFrom;
            return (
              <Fragment key={m.id}>
                {newDay && (
                  <li className="my-3 flex justify-center">
                    <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-gray-600 shadow-sm">{day}</span>
                  </li>
                )}
                {m.id === unreadFrom && (
                  <li id="unread-divider" className="my-3 rounded-lg bg-white/70 py-1 text-center text-xs font-semibold text-court-700">
                    Unread messages
                  </li>
                )}
                <MessageRow
                  m={m}
                  mine={m.user_id === me}
                  showAuthor={!isDm}
                  first={first}
                  last={last}
                  quote={quoteFor(m.reply_to)}
                  reactions={reactions[m.id]}
                  me={me}
                  headband={oleg.headband}
                  onOpen={() => setSheetFor(m)}
                  onReply={() => startReply(m)}
                  onReact={(e) => react(m, e)}
                  onRetry={() => retry(m)}
                  onPhoto={(url) => setViewer(url)}
                  onJump={jumpTo}
                  onAuthor={() => m.author && setPlayer(m.author)}
                  onImageLoad={() => atBottomRef.current && scrollToBottom()}
                />
              </Fragment>
            );
          })}
        </ul>
      )}

      {/* space for the input panel */}
      <div style={{ height: `calc(${composerH + 8}px + ${bottomGap})` }} />

      {/* "↓" button with the number of new messages */}
      {!atBottom && (
        <button
          type="button"
          onClick={() => scrollToBottom(true)}
          style={{ bottom: `calc(${composerH + 12}px + ${bottomGap})` }}
          className="fixed right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-xl text-gray-600 shadow-lg ring-1 ring-gray-200"
          aria-label="Scroll to the newest messages"
        >
          ↓
          {newBelow > 0 && (
            <span className="absolute -top-2 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-court-600 px-1 text-[11px] font-bold text-white">
              {newBelow}
            </span>
          )}
        </button>
      )}

      <form
        ref={composerRef}
        onSubmit={submit}
        style={{ bottom: bottomGap }}
        className={`fixed inset-x-0 z-10 border-t border-gray-200 bg-white/95 backdrop-blur ${aboveNav ? "" : "pb-[env(safe-area-inset-bottom)]"}`}
      >
        <div className="mx-auto max-w-xl">
          {typingNames.length > 0 && (
            <div className="px-4 pt-1.5 text-xs text-court-700">
              {isDm ? "typing" : typingNames.length === 1 ? `${typingNames[0]} is typing` : `${typingNames.length} players are typing`}
              <span className="typing-dots">
                <span>.</span>
                <span>.</span>
                <span>.</span>
              </span>
            </div>
          )}

          {(replyTo || editing) && (
            <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-2">
              <span className="text-lg text-court-600">{editing ? "✏️" : "↩️"}</span>
              <div className="min-w-0 flex-1 border-l-2 border-court-500 pl-2 text-sm">
                <div className="font-semibold text-court-700">
                  {editing ? "Edit message" : `Reply to ${replyTo!.user_id === me ? "yourself" : replyTo!.author?.name ?? "Player"}`}
                </div>
                <div className="truncate text-gray-600">{previewText((editing ?? replyTo)!)}</div>
              </div>
              <button type="button" className="px-2 text-2xl text-gray-400" onClick={() => (editing ? cancelEdit() : setReplyTo(null))} aria-label="Cancel">
                ×
              </button>
            </div>
          )}

          {photo && (
            <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-2">
              <img src={photo.url} alt="" className="h-16 w-16 rounded-lg object-cover" />
              <span className="flex-1 text-sm text-gray-600">Add a caption or just send the photo</span>
              <button type="button" className="px-2 text-2xl text-gray-400" onClick={() => setPhoto(null)} aria-label="Remove photo">
                ×
              </button>
            </div>
          )}

          {stickers && (
            <div className="grid grid-cols-5 gap-1 border-b border-gray-100 px-4 py-2 sm:grid-cols-9">
              {OLEG_MOODS.map((mood) => (
                <button
                  key={mood}
                  type="button"
                  onClick={() => {
                    setStickers(false);
                    queue(stickerCode(mood));
                  }}
                  className="flex items-center justify-center rounded-xl py-1 hover:bg-court-50 active:scale-95"
                  aria-label={`Send Oleg sticker: ${mood}`}
                >
                  <OlegSvg size={44} mood={mood} headband={oleg.headband} ring={false} />
                </button>
              ))}
            </div>
          )}

          <div className="flex items-end gap-1.5 px-2 py-2">
            {!editing && (
              <>
                <button
                  type="button"
                  onClick={() => setStickers((v) => !v)}
                  className={`flex h-11 w-10 shrink-0 items-center justify-center rounded-full text-2xl ${stickers ? "bg-court-100" : ""}`}
                  aria-label="Oleg stickers"
                >
                  🥑
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex h-11 w-10 shrink-0 items-center justify-center rounded-full text-gray-500"
                  aria-label="Send a photo"
                >
                  <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21.4 11.1 12.2 20.3a6 6 0 0 1-8.5-8.5l9.2-9.2a4 4 0 0 1 5.7 5.7l-9.2 9.2a2 2 0 0 1-2.8-2.8l8.5-8.5" />
                  </svg>
                </button>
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
              </>
            )}
            <textarea
              ref={inputRef}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-3xl border border-gray-300 bg-white px-4 py-2.5 text-[16px] leading-snug outline-none focus:border-court-500"
              rows={1}
              placeholder={photo ? "Caption…" : "Message"}
              value={text}
              maxLength={2000}
              onChange={(e) => onType(e.target.value)}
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
            <button
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-court-600 text-white shadow-sm transition active:scale-90 disabled:bg-gray-300"
              disabled={!text.trim() && !photo}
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

      {sheetFor && (
        <MessageSheet
          message={sheetFor}
          mine={sheetFor.user_id === me}
          isAdmin={isAdmin}
          myReaction={reactions[sheetFor.id]?.[me]}
          canMessagePrivately={!isDm}
          onClose={() => setSheetFor(null)}
          onReact={(e) => react(sheetFor, e)}
          onReply={() => startReply(sheetFor)}
          onEdit={() => startEdit(sheetFor)}
          onDelete={() => remove(sheetFor)}
          onPlayer={() => {
            setSheetFor(null);
            if (sheetFor.author) setPlayer(sheetFor.author);
          }}
          onMessagePrivately={async () => {
            setSheetFor(null);
            try {
              router.push(`/chats/${await openDm(sheetFor.user_id)}`);
            } catch (e) {
              alert(errorText(e));
            }
          }}
        />
      )}
      {player && <PlayerSheet player={player} onClose={() => setPlayer(null)} />}
      {viewer && <PhotoViewer url={viewer} onClose={() => setViewer(null)} />}
    </div>
  );
}

// =====================================================================
// One message: bubble, reply quote, photo, time, reactions; swipe → reply
// =====================================================================
function MessageRow({
  m,
  mine,
  showAuthor,
  first,
  last,
  quote,
  reactions,
  me,
  headband,
  onOpen,
  onReply,
  onReact,
  onRetry,
  onPhoto,
  onJump,
  onAuthor,
  onImageLoad,
}: {
  m: ChatMessage;
  mine: boolean;
  showAuthor: boolean;
  first: boolean;
  last: boolean;
  quote: Quoted | null;
  reactions?: Record<string, string>;
  me: string;
  headband: string;
  onOpen: () => void;
  onReply: () => void;
  onReact: (emoji: string) => void;
  onRetry: () => void;
  onPhoto: (url: string) => void;
  onJump: (id: string) => void;
  onAuthor: () => void;
  onImageLoad: () => void;
}) {
  const [dx, setDx] = useState(0);
  const touch = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const sticker = parseSticker(m.body);
  const name = m.author?.name ?? "Player";
  const img = m.localImage ?? m.image_url;

  // reactions summary: [["❤️", 2, true], …]
  const counts = new Map<string, { n: number; mineToo: boolean }>();
  for (const [uid, e] of Object.entries(reactions ?? {})) {
    const c = counts.get(e) ?? { n: 0, mineToo: false };
    counts.set(e, { n: c.n + 1, mineToo: c.mineToo || uid === me });
  }

  const metaInner = (
    <>
      {m.edited_at && <span>edited</span>}
      <span>{hhmm(m.created_at)}</span>
      {mine && <span>{m.status === "sending" ? "🕓" : m.status === "failed" ? "⚠️" : "✓"}</span>}
    </>
  );
  const meta = (
    <span className={`ml-2 inline-flex translate-y-1 items-center gap-1 align-bottom text-[11px] whitespace-nowrap ${mine ? "text-court-100" : "text-gray-400"}`}>
      {metaInner}
    </span>
  );

  return (
    <li
      id={`msg-${m.id}`}
      className={`relative flex items-end gap-1.5 ${mine ? "justify-end" : ""} ${first ? "mt-2" : "mt-0.5"}`}
      style={{ transform: dx ? `translateX(${dx}px)` : undefined, transition: dx ? "none" : "transform 0.2s" }}
      onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, moved: false })}
      onTouchMove={(e) => {
        const t = touch.current;
        if (!t) return;
        const ddx = e.touches[0].clientX - t.x;
        const ddy = Math.abs(e.touches[0].clientY - t.y);
        if (ddy > 30) return setDx(0);
        if (ddx > 8) t.moved = true;
        if (ddx > 0) setDx(Math.min(ddx, 80));
      }}
      onTouchEnd={() => {
        if (dx > 55 && !m.status) {
          navigator.vibrate?.(15);
          onReply();
        }
        setDx(0);
      }}
    >
      {dx > 20 && <span className="absolute -left-7 text-lg text-court-600">↩️</span>}

      {showAuthor && !mine && (
        <button type="button" className="w-8 shrink-0" onClick={onAuthor} aria-label={`${name}'s profile`}>
          {last && <Avatar name={name} url={m.author?.avatar_url} size={32} />}
        </button>
      )}

      <div className={`flex max-w-[80%] flex-col ${mine ? "items-end" : "items-start"}`}>
        <div
          role="button"
          tabIndex={0}
          onClick={(e) => {
            if (touch.current?.moved) return;
            if ((e.target as HTMLElement).closest("a,[data-noopen]")) return;
            onOpen();
          }}
          onDoubleClick={() => !m.status && onReact("❤️")}
          className={
            sticker
              ? "cursor-pointer"
              : `cursor-pointer overflow-hidden text-left text-[15px] leading-snug shadow-sm ${
                  mine ? "bg-court-600 text-white" : "bg-white text-gray-900"
                } ${img ? "rounded-2xl" : "rounded-2xl px-3 py-1.5"} ${last ? (mine ? "rounded-br-md" : "rounded-bl-md") : ""} ${
                  m.status === "failed" ? "opacity-70" : ""
                }`
          }
        >
          {showAuthor && !mine && first && !sticker && (
            <div data-noopen onClick={onAuthor} className={`cursor-pointer text-[13px] font-semibold ${nameColor(m.user_id)} ${img ? "px-3 pt-1.5" : ""}`}>
              {name}
              {m.author?.country && <span className="font-normal text-gray-400"> · {m.author.country}</span>}
            </div>
          )}

          {quote && (
            <div
              data-noopen
              onClick={() => onJump(quote.id)}
              className={`my-1 cursor-pointer rounded-lg border-l-4 px-2 py-1 text-[13px] ${
                mine && !sticker ? "border-white/70 bg-white/15" : "border-court-500 bg-court-50"
              } ${img ? "mx-2" : ""}`}
            >
              <div className={`font-semibold ${mine && !sticker ? "text-white" : "text-court-700"}`}>
                {quote.user_id === me ? "You" : quote.author?.name ?? "Player"}
              </div>
              <div className={`line-clamp-2 ${mine && !sticker ? "text-white/85" : "text-gray-600"}`}>{previewText(quote)}</div>
            </div>
          )}

          {sticker ? (
            <div className="flex flex-col items-end">
              <OlegSvg size={96} mood={sticker} headband={headband} ring={false} />
              <span className="inline-flex items-center gap-1 rounded-full bg-white/80 px-2 py-0.5 text-[11px] text-gray-500">{metaInner}</span>
            </div>
          ) : (
            <>
              {img && (
                <div className="relative" data-noopen onClick={() => !m.status && onPhoto(img)}>
                  <img src={img} alt="Photo" onLoad={onImageLoad} className="max-h-80 w-full min-w-48 cursor-zoom-in object-cover" />
                  {m.status === "sending" && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <div className="h-8 w-8 animate-spin rounded-full border-4 border-white/40 border-t-white" />
                    </div>
                  )}
                </div>
              )}
              {(m.body.trim() || img) && (
                <div className={`break-words whitespace-pre-wrap ${img ? "px-3 py-1.5" : ""}`}>
                  <Linkified text={m.body} mine={mine} />
                  {meta}
                </div>
              )}
            </>
          )}
        </div>

        {m.status === "failed" && (
          <button type="button" onClick={onRetry} className="mt-0.5 px-1 text-xs font-semibold text-red-600">
            Not sent · Tap to retry
          </button>
        )}

        {counts.size > 0 && (
          <div className={`-mt-1 flex flex-wrap gap-1 ${mine ? "justify-end pr-1" : "pl-1"}`}>
            {[...counts.entries()].map(([e, c]) => (
              <button
                key={e}
                type="button"
                onClick={() => onReact(e)}
                className={`relative z-[1] flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-sm shadow-sm ring-1 ${
                  c.mineToo ? "bg-court-100 ring-court-300" : "bg-white ring-gray-200"
                }`}
              >
                {e}
                {c.n > 1 && <span className="text-xs font-semibold text-gray-600">{c.n}</span>}
              </button>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

/** Text with clickable links */
function Linkified({ text, mine }: { text: string; mine: boolean }) {
  const parts = text.split(/(https?:\/\/[^\s]+|www\.[^\s]+)/g);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <a
            key={i}
            href={p.startsWith("http") ? p : `https://${p}`}
            target="_blank"
            rel="noopener noreferrer"
            className={`underline ${mine ? "text-white" : "text-sky-700"}`}
          >
            {p}
          </a>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        )
      )}
    </>
  );
}
