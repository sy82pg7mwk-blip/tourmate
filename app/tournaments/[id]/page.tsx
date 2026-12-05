"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { POST_CATEGORIES } from "@/lib/constants";
import { fmtDay, fmtRange, overlaps } from "@/lib/format";
import type { Attendance, PostCategory, Profile, Tournament } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { CategoryBadge } from "@/components/TournamentCard";
import { ContactButtons } from "@/components/ContactButtons";
import { GoingForm } from "@/components/GoingForm";
import { PostCard, type PostWithAuthor } from "@/components/PostCard";
import { PostForm } from "@/components/PostForm";
import { Empty, ErrorBox, Spinner, errorText } from "@/components/ui";

type Player = Attendance & { player: Profile | null };

const PROFILE_COLS = "id,name,country,tour,whatsapp,telegram,instagram";

export default function TournamentPage() {
  const { id } = useParams<{ id: string }>();
  const { userId } = useAuth();
  const [tournament, setTournament] = useState<Tournament | null | undefined>(undefined);
  const [players, setPlayers] = useState<Player[]>([]);
  const [posts, setPosts] = useState<PostWithAuthor[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"board" | "players">("board");
  const [filter, setFilter] = useState<PostCategory | "all">("all");
  const [editingGoing, setEditingGoing] = useState(false);
  const [writing, setWriting] = useState(false);

  const load = useCallback(async () => {
    const sb = supabase();
    const [t, a, p] = await Promise.all([
      sb.from("tournaments").select("*").eq("id", id).maybeSingle(),
      sb.from("attendances").select(`*, player:profiles(${PROFILE_COLS})`).eq("tournament_id", id).order("arrival_date"),
      sb.from("posts").select(`*, author:profiles(${PROFILE_COLS})`).eq("tournament_id", id).order("created_at", { ascending: false }),
    ]);
    const err = t.error || a.error || p.error;
    if (err) setError(errorText(err));
    setTournament((t.data as Tournament) ?? null);
    setPlayers((a.data as Player[]) ?? []);
    setPosts((p.data as PostWithAuthor[]) ?? []);
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const me = players.find((p) => p.user_id === userId) ?? null;

  const visiblePosts = useMemo(() => {
    const list = filter === "all" ? posts : posts.filter((p) => p.category === filter);
    // open posts first, closed at the bottom
    return [...list].sort((a, b) => Number(a.is_closed) - Number(b.is_closed));
  }, [posts, filter]);

  async function notGoing() {
    if (!me || !confirm("Remove yourself from this tournament?")) return;
    const { error } = await supabase().from("attendances").delete().eq("id", me.id);
    if (error) alert(errorText(error));
    else load();
  }

  if (tournament === undefined) return <Spinner />;
  if (tournament === null)
    return (
      <div className="space-y-3">
        {error && <ErrorBox>{error}</ErrorBox>}
        <Empty>Tournament not found.</Empty>
        <Link href="/" className="btn-secondary w-full">
          ← Back to tournaments
        </Link>
      </div>
    );

  const openCount = (c: PostCategory | "all") =>
    posts.filter((p) => !p.is_closed && (c === "all" || p.category === c)).length;

  return (
    <div className="space-y-4">
      <Link href="/" className="text-sm text-court-700">
        ← Tournaments
      </Link>

      {/* Header */}
      <section className="card space-y-1">
        <CategoryBadge category={tournament.category} />
        <h1 className="text-xl font-bold">{tournament.name}</h1>
        <p className="text-sm text-gray-600">
          📍 {tournament.city}, {tournament.country}
        </p>
        <p className="text-sm text-gray-600">🗓️ {fmtRange(tournament.start_date, tournament.end_date)}</p>
      </section>

      {/* I'm going */}
      <section className={`card ${me ? "border-court-300 bg-court-50" : ""}`}>
        {editingGoing ? (
          <>
            <h2 className="mb-3 font-semibold">{me ? "Change your dates" : "When are you there?"}</h2>
            <GoingForm
              tournament={tournament}
              existing={me}
              onCancel={() => setEditingGoing(false)}
              onDone={() => {
                setEditingGoing(false);
                load();
              }}
            />
          </>
        ) : me ? (
          <div className="space-y-3">
            <div>
              <div className="font-semibold text-court-800">✅ You&apos;re going</div>
              <div className="text-sm text-gray-700">
                {fmtDay(me.arrival_date)} → {fmtDay(me.departure_date)}
              </div>
            </div>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" onClick={() => setEditingGoing(true)}>
                Change dates
              </button>
              <button className="btn-danger flex-1" onClick={notGoing}>
                Not going
              </button>
            </div>
          </div>
        ) : (
          <button className="btn-primary w-full py-3 text-base" onClick={() => setEditingGoing(true)}>
            🎾 I&apos;m going
          </button>
        )}
      </section>

      {error && <ErrorBox>{error}</ErrorBox>}

      {/* Tabs */}
      <div className="grid grid-cols-2 rounded-xl bg-gray-200 p-1 text-sm font-semibold">
        <button className={`rounded-lg py-2 ${tab === "board" ? "bg-white shadow-sm" : "text-gray-600"}`} onClick={() => setTab("board")}>
          Board ({openCount("all")})
        </button>
        <button className={`rounded-lg py-2 ${tab === "players" ? "bg-white shadow-sm" : "text-gray-600"}`} onClick={() => setTab("players")}>
          Players ({players.length})
        </button>
      </div>

      {tab === "board" ? (
        <div className="space-y-3">
          {writing ? (
            <PostForm
              tournamentId={tournament.id}
              initialCategory={filter === "all" ? undefined : filter}
              onCancel={() => setWriting(false)}
              onDone={() => {
                setWriting(false);
                load();
              }}
            />
          ) : (
            <button className="btn-primary w-full" onClick={() => setWriting(true)}>
              + New post
            </button>
          )}

          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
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

          {visiblePosts.length === 0 ? (
            <Empty>No posts here yet. Be the first — someone else is probably looking too!</Empty>
          ) : (
            visiblePosts.map((p) => <PostCard key={p.id} post={p} tournamentName={tournament.name} onChanged={load} />)
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {players.length === 0 ? (
            <Empty>Nobody has joined yet. Tap “I&apos;m going” to be the first.</Empty>
          ) : (
            players.map((p) => {
              const isMe = p.user_id === userId;
              const sameDays = !isMe && me && overlaps(me.arrival_date, me.departure_date, p.arrival_date, p.departure_date);
              return (
                <div key={p.id} className="card space-y-2">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-court-100 font-bold text-court-700">
                      {(p.player?.name ?? "?").slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">
                        {p.player?.name ?? "Player"} {isMe && <span className="font-normal text-court-700">(you)</span>}
                      </div>
                      <div className="text-sm text-gray-600">
                        {p.player?.country} · {p.player?.tour === "women" ? "Women's" : "Men's"}
                      </div>
                    </div>
                    <div className="text-right text-sm">
                      <div className="font-medium">
                        {fmtDay(p.arrival_date)} → {fmtDay(p.departure_date)}
                      </div>
                      {sameDays && <div className="text-xs font-medium text-court-700">same days as you</div>}
                    </div>
                  </div>
                  {!isMe && p.player && (
                    <ContactButtons
                      size="sm"
                      person={p.player}
                      message={`Hi ${p.player.name}! I found you on TourMate — I'm also going to ${tournament.name}.`}
                    />
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
