"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { Avatar } from "@/components/Avatar";
import { PostCard, type PostWithAuthor } from "@/components/PostCard";
import { ProfileForm } from "@/components/ProfileForm";
import { Empty, ErrorBox, Spinner, errorText } from "@/components/ui";

export default function ProfilePage() {
  const { userId, profile } = useAuth();
  const [tab, setTab] = useState<"posts" | "edit">("posts");
  const [posts, setPosts] = useState<PostWithAuthor[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase()
      .from("posts")
      .select("*, section:sections(id,name,country,flag)")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) setError(errorText(error));
    setPosts((data as PostWithAuthor[]) ?? []);
  }, [userId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!profile) return null;

  return (
    <div className="space-y-4">
      <section className="flex items-center gap-3">
        <Avatar name={profile.name} url={profile.avatar_url} size={64} />
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 truncate text-xl font-bold">
            {profile.name}
            {profile.is_admin && <span className="chip bg-ball text-court-900">Admin</span>}
          </h1>
          <p className="text-sm text-gray-600">
            {profile.country} · {profile.tour === "women" ? "Women's tour" : "Men's tour"}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-2 rounded-xl bg-gray-200 p-1 text-sm font-semibold">
        {(
          [
            ["posts", "My posts"],
            ["edit", "Edit profile"],
          ] as const
        ).map(([v, l]) => (
          <button key={v} className={`rounded-lg py-2 ${tab === v ? "bg-white shadow-sm" : "text-gray-600"}`} onClick={() => setTab(v)}>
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

      {tab === "posts" &&
        (posts === null ? (
          <Spinner />
        ) : posts.length === 0 ? (
          <Empty>You have no posts yet. Open a place and tap “+ New post”.</Empty>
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
