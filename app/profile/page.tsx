"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { todayISO } from "@/lib/format";
import type { Attendance, Tournament } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { PostCard, type PostWithAuthor } from "@/components/PostCard";
import { ProfileForm } from "@/components/ProfileForm";
import { TournamentCard } from "@/components/TournamentCard";
import { Empty, ErrorBox, Spinner, errorText } from "@/components/ui";

type MyAttendance = Attendance & { tournament: Tournament | null };

export default function ProfilePage() {
  const { userId, profile } = useAuth();
  const [tab, setTab] = useState<"tournaments" | "posts" | "edit">("tournaments");
  const [attendances, setAttendances] = useState<MyAttendance[] | null>(null);
  const [posts, setPosts] = useState<PostWithAuthor[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const sb = supabase();
    const [a, p] = await Promise.all([
      sb.from("attendances").select("*, tournament:tournaments(*)").eq("user_id", userId),
      sb.from("posts").select("*, tournament:tournaments(id,name)").eq("user_id", userId).order("created_at", { ascending: false }),
    ]);
    const err = a.error || p.error;
    if (err) setError(errorText(err));
    const list = ((a.data as MyAttendance[]) ?? []).filter((x) => x.tournament);
    list.sort((x, y) => x.tournament!.start_date.localeCompare(y.tournament!.start_date));
    setAttendances(list);
    setPosts((p.data as PostWithAuthor[]) ?? []);
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  const today = todayISO();
  const upcoming = attendances?.filter((a) => a.tournament!.end_date >= today) ?? [];
  const past = attendances?.filter((a) => a.tournament!.end_date < today) ?? [];

  return (
    <div className="space-y-4">
      <section className="flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-court-600 text-2xl font-bold text-white">
          {profile?.name.slice(0, 1).toUpperCase()}
        </div>
        <div>
          <h1 className="text-xl font-bold">{profile?.name}</h1>
          <p className="text-sm text-gray-600">
            {profile?.country} · {profile?.tour === "women" ? "Women's tour" : "Men's tour"}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-3 rounded-xl bg-gray-200 p-1 text-sm font-semibold">
        {(
          [
            ["tournaments", "Tournaments"],
            ["posts", "My posts"],
            ["edit", "Edit"],
          ] as const
        ).map(([v, l]) => (
          <button key={v} className={`rounded-lg px-1 py-2 ${tab === v ? "bg-white shadow-sm" : "text-gray-600"}`} onClick={() => setTab(v)}>
            {l}
          </button>
        ))}
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}

      {tab === "edit" && (
        <div className="space-y-3">
          <div className="card">
            <ProfileForm />
          </div>
          <p className="px-1 text-xs text-gray-500">
            Your account is stored in this browser — no email or password. If you clear the browser data or switch phones,
            you will start with a new empty profile.
          </p>
        </div>
      )}

      {tab === "tournaments" &&
        (attendances === null ? (
          <Spinner />
        ) : attendances.length === 0 ? (
          <Empty>You haven&apos;t joined any tournament yet. Open a tournament and tap “I&apos;m going”.</Empty>
        ) : (
          <div className="space-y-3">
            {upcoming.map((a) => (
              <TournamentCard key={a.id} t={a.tournament!} going />
            ))}
            {past.length > 0 && <h2 className="pt-2 text-sm font-semibold text-gray-500">Past</h2>}
            {past.map((a) => (
              <div key={a.id} className="opacity-60">
                <TournamentCard t={a.tournament!} going />
              </div>
            ))}
          </div>
        ))}

      {tab === "posts" &&
        (posts === null ? (
          <Spinner />
        ) : posts.length === 0 ? (
          <Empty>You have no posts yet.</Empty>
        ) : (
          <div className="space-y-3">
            {posts.map((p) => (
              <PostCard key={p.id} post={{ ...p, author: profile }} onChanged={load} />
            ))}
          </div>
        ))}
    </div>
  );
}
