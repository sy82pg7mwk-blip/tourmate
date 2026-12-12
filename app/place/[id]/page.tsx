"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { POST_CATEGORIES } from "@/lib/constants";
import { AUTHOR_COLS, type PostCategory, type Section } from "@/lib/types";
import { Chat } from "@/components/Chat";
import { Oleg } from "@/components/Oleg";
import { boardPhrases } from "@/lib/oleg";
import { PostCard, type PostWithAuthor } from "@/components/PostCard";
import { PostForm } from "@/components/PostForm";
import { Empty, ErrorBox, Spinner, errorText } from "@/components/ui";
import { Badge, useUnread } from "@/components/Unread";

type Tab = "board" | "chat";

export default function SectionPage() {
  const { id } = useParams<{ id: string }>();
  const [section, setSection] = useState<Section | null | undefined>(undefined);
  const [posts, setPosts] = useState<PostWithAuthor[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTabState] = useState<Tab>("board");
  const [filter, setFilter] = useState<PostCategory | "all">("all");
  const [writing, setWriting] = useState(false);
  const { counts } = useUnread();

  // remember the open tab in the address (#chat), so "back" and reload keep it
  useEffect(() => {
    if (location.hash === "#chat") setTabState("chat");
  }, []);
  function setTab(t: Tab) {
    setTabState(t);
    history.replaceState(null, "", t === "chat" ? "#chat" : location.pathname);
    window.scrollTo({ top: 0 });
  }

  const loadPosts = useCallback(async () => {
    const { data, error } = await supabase()
      .from("posts")
      .select(`*, author:profiles(${AUTHOR_COLS})`)
      .eq("section_id", id)
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) setError(errorText(error));
    setPosts((data as PostWithAuthor[]) ?? []);
  }, [id]);

  useEffect(() => {
    supabase()
      .from("sections")
      .select("*")
      .eq("id", id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) setError(errorText(error));
        setSection((data as Section) ?? null);
      });
    loadPosts();
  }, [id, loadPosts]);

  const visible = useMemo(() => {
    const list = (posts ?? []).filter((p) => filter === "all" || p.category === filter);
    return [...list].sort((a, b) => Number(a.is_closed) - Number(b.is_closed)); // open first
  }, [posts, filter]);

  const openCount = (c: PostCategory | "all") =>
    (posts ?? []).filter((p) => !p.is_closed && (c === "all" || p.category === c)).length;

  if (section === undefined) return <Spinner />;
  if (section === null)
    return (
      <div className="space-y-3">
        {error && <ErrorBox>{error}</ErrorBox>}
        <Empty>This place was not found — it may have been deleted.</Empty>
        <Link href="/" className="btn-secondary w-full">
          ← Back
        </Link>
      </div>
    );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Link href="/" className="text-2xl text-court-700" aria-label="Back">
          ‹
        </Link>
        <span className="text-3xl leading-none">{section.flag || "🎾"}</span>
        <div className="min-w-0">
          <h1 className="truncate text-2xl leading-tight font-bold">{section.name}</h1>
          {section.country && <p className="text-sm text-gray-500">{section.country}</p>}
        </div>
      </div>

      {/* Tabs stay on top while scrolling */}
      <div className="sticky top-[calc(3.5rem+1px+env(safe-area-inset-top))] z-10 -mx-4 bg-gray-50/95 px-4 py-2 backdrop-blur">
        <div className="grid grid-cols-2 rounded-xl bg-gray-200 p-1 text-sm font-semibold">
          <button className={`rounded-lg py-2 ${tab === "board" ? "bg-white shadow-sm" : "text-gray-600"}`} onClick={() => setTab("board")}>
            📋 Board
          </button>
          <button className={`rounded-lg py-2 ${tab === "chat" ? "bg-white shadow-sm" : "text-gray-600"}`} onClick={() => setTab("chat")}>
            💬 Chat {tab !== "chat" && <Badge n={counts[id] ?? 0} className="ml-1" />}
          </button>
        </div>
        {tab === "board" && (
          <div className="-mx-4 mt-2 flex gap-2 overflow-x-auto px-4 pb-1">
            {[{ value: "all" as const, label: "All", emoji: "" }, ...POST_CATEGORIES].map((c) => (
              <button
                key={c.value}
                onClick={() => setFilter(c.value)}
                className={`chip shrink-0 px-3 py-1.5 text-sm ${filter === c.value ? "bg-court-600 text-white" : "bg-white text-gray-700 ring-1 ring-gray-300"}`}
              >
                {c.emoji} {c.label}
                <span className="opacity-70">{openCount(c.value)}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}

      {tab === "chat" ? (
        <Chat room={{ kind: "section", id: section.id }} />
      ) : (
        <div className="space-y-3">
          {!writing && <Oleg phrases={boardPhrases} size={52} />}
          {writing ? (
            <PostForm
              sectionId={section.id}
              initialCategory={filter === "all" ? undefined : filter}
              onCancel={() => setWriting(false)}
              onDone={() => {
                setWriting(false);
                loadPosts();
              }}
            />
          ) : (
            <button className="btn-primary w-full" onClick={() => setWriting(true)}>
              + New post
            </button>
          )}

          {posts === null ? (
            <Spinner />
          ) : visible.length === 0 ? (
            <Empty>No posts here yet. Be the first — someone else is probably looking too!</Empty>
          ) : (
            visible.map((p) => <PostCard key={p.id} post={p} onChanged={loadPosts} />)
          )}
        </div>
      )}
    </div>
  );
}
