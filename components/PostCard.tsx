"use client";

import Link from "next/link";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { categoryInfo } from "@/lib/constants";
import { fmtDay, timeAgo } from "@/lib/format";
import type { Post, Profile } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { ContactButtons } from "./ContactButtons";
import { errorText } from "./ui";

export type PostWithAuthor = Post & {
  author?: Profile | null;
  tournament?: { id: string; name: string } | null;
};

export function PostCard({
  post,
  tournamentName,
  onChanged,
}: {
  post: PostWithAuthor;
  tournamentName?: string;
  onChanged: () => void;
}) {
  const { userId } = useAuth();
  const [busy, setBusy] = useState(false);
  const mine = post.user_id === userId;
  const cat = categoryInfo(post.category);
  const tName = tournamentName ?? post.tournament?.name;

  async function toggleClosed() {
    setBusy(true);
    const { error } = await supabase().from("posts").update({ is_closed: !post.is_closed }).eq("id", post.id);
    setBusy(false);
    if (error) alert(errorText(error));
    else onChanged();
  }

  async function remove() {
    if (!confirm("Delete this post? This cannot be undone.")) return;
    setBusy(true);
    const { error } = await supabase().from("posts").delete().eq("id", post.id);
    setBusy(false);
    if (error) alert(errorText(error));
    else onChanged();
  }

  return (
    <article className={`card space-y-3 ${post.is_closed ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={`chip ${cat.color}`}>
          {cat.emoji} {cat.label}
        </span>
        {post.is_closed && <span className="chip bg-gray-200 text-gray-700">Closed</span>}
        {post.event_date && <span className="chip bg-gray-100 text-gray-700">📅 {fmtDay(post.event_date)}</span>}
        {post.price && <span className="chip bg-gray-100 text-gray-700">💶 {post.price}</span>}
        <span className="ml-auto text-xs text-gray-400">{timeAgo(post.created_at)}</span>
      </div>

      {post.tournament && (
        <Link href={`/tournaments/${post.tournament.id}`} className="block text-xs font-medium text-court-700">
          {post.tournament.name} →
        </Link>
      )}

      <p className="text-[15px] leading-snug whitespace-pre-wrap break-words">{post.body}</p>

      {post.author && (
        <div className="text-sm text-gray-600">
          <span className="font-semibold text-gray-800">{post.author.name}</span> · {post.author.country}
          {mine && <span className="ml-1 text-court-700">(you)</span>}
        </div>
      )}

      {!mine && post.author && !post.is_closed && (
        <ContactButtons
          person={post.author}
          message={`Hi ${post.author.name}! I saw your "${cat.label}" post on TourMate${tName ? ` (${tName})` : ""}.`}
        />
      )}

      {mine && (
        <div className="flex gap-2">
          <button className="btn-secondary flex-1" onClick={toggleClosed} disabled={busy}>
            {post.is_closed ? "Reopen" : "Close"}
          </button>
          <button className="btn-danger flex-1" onClick={remove} disabled={busy}>
            Delete
          </button>
        </div>
      )}
    </article>
  );
}
