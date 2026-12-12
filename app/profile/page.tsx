"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/components/AuthProvider";
import { Avatar } from "@/components/Avatar";
import { PostCard, type PostWithAuthor } from "@/components/PostCard";
import { ProfileForm } from "@/components/ProfileForm";
import { SaveAccountForm } from "@/components/SaveAccountForm";
import { Oleg } from "@/components/Oleg";
import { OlegSettingsCard } from "@/components/OlegSettingsCard";
import Link from "next/link";
import { DeleteAccount } from "@/components/DeleteAccount";
import { FeedbackCard } from "@/components/FeedbackCard";
import { LegalLinks } from "@/components/LegalPage";
import { profilePhrases } from "@/lib/oleg";
import { Empty, ErrorBox, Spinner, errorText } from "@/components/ui";

export default function ProfilePage() {
  const { userId, profile, email, isAnonymous, signOut } = useAuth();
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

      <Oleg phrases={profilePhrases({ hasPhoto: Boolean(profile.avatar_url), saved: !isAnonymous })} size={52} />

      {isAnonymous && <SaveAccountForm />}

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

      <OlegSettingsCard />

      <FeedbackCard />

      {profile.is_admin && (
        <Link href="/admin" className="card flex items-center justify-between font-semibold">
          <span>🛡️ Moderation: reports & feedback</span>
          <span className="text-gray-400">›</span>
        </Link>
      )}

      <section className="card space-y-3">
        <h2 className="font-semibold">Account</h2>
        {isAnonymous ? (
          <p className="text-sm text-amber-800">Not saved yet — add an email and password above.</p>
        ) : (
          <p className="text-sm text-gray-600">
            Logged in as <b className="break-all text-gray-900">{email}</b>. Use this email and password to log in on any phone.
          </p>
        )}
        <button
          className="btn-secondary w-full"
          onClick={async () => {
            if (
              isAnonymous &&
              !confirm("Your account is NOT saved. If you log out now, you will lose this profile forever. Log out anyway?")
            )
              return;
            await signOut();
          }}
        >
          Log out
        </button>
      </section>

      <DeleteAccount />
      <LegalLinks />
    </div>
  );
}
