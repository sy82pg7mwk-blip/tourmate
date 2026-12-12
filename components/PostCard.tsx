"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { olegSay } from "@/lib/oleg";
import { categoryInfo } from "@/lib/constants";
import { fmtDay, timeAgo } from "@/lib/format";
import type { Author, Post } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { ContactButtons } from "./ContactButtons";
import { ReportButton } from "./ReportButton";
import { MessageButton } from "./PlayerSheet";
import { errorText } from "./ui";

export type PostWithAuthor = Post & {
  author?: Author | null;
  section?: { id: string; name: string; country: string | null; flag: string | null } | null;
};

export function PostCard({ post, onChanged }: { post: PostWithAuthor; onChanged: () => void }) {
  const { userId, profile } = useAuth();
  const isAdmin = Boolean(profile?.is_admin);
  const [busy, setBusy] = useState(false);
  const mine = post.user_id === userId;
  const cat = categoryInfo(post.category);
  const author = post.author;

  async function toggleClosed() {
    setBusy(true);
    const { error } = await supabase().from("posts").update({ is_closed: !post.is_closed }).eq("id", post.id);
    setBusy(false);
    if (error) alert(errorText(error));
    else {
      if (post.is_closed) olegSay("wink", "Back in the game! 🎾");
      else olegSay("love", "Found someone? Awesome! 🙌");
      onChanged();
    }
  }

  async function remove() {
    if (!confirm(mine ? "Delete this post? This cannot be undone." : "Delete this post as admin? This cannot be undone.")) return;
    setBusy(true);
    const { error } = await supabase().from("posts").delete().eq("id", post.id);
    setBusy(false);
    if (error) alert(errorText(error));
    else {
      olegSay("sad", "Bye-bye, post 😢");
      onChanged();
    }
  }

  return (
    <article className={`card space-y-3 ${post.is_closed ? "opacity-60" : ""}`}>
      <header className="flex items-center gap-3">
        <Avatar name={author?.name ?? "?"} url={author?.avatar_url} size={40} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-semibold">
            {author?.name ?? "Player"} {mine && <span className="font-normal text-court-700">(you)</span>}
          </div>
          <div className="truncate text-xs text-gray-500">
            {author?.country}
            {author && " · "}
            {timeAgo(post.created_at)}
            {post.section && ` · ${post.section.flag ?? ""} ${post.section.name}`}
          </div>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <span className={`chip ${cat.color}`}>
          {cat.emoji} {cat.label}
        </span>
        {post.is_closed && <span className="chip bg-gray-200 text-gray-700">Closed</span>}
        {post.event_date && <span className="chip bg-gray-100 text-gray-700">📅 {fmtDay(post.event_date)}</span>}
        {post.price && <span className="chip bg-gray-100 text-gray-700">💶 {post.price}</span>}
      </div>

      <p className="text-[15px] leading-snug break-words whitespace-pre-wrap">{post.body}</p>

      {!mine && author && !post.is_closed && (
        <div className="flex flex-wrap items-center gap-2">
          <MessageButton playerId={author.id} className="inline-flex items-center rounded-full bg-court-600 px-3.5 py-1.5 text-sm font-semibold text-white" />
          <ContactButtons
            person={author}
            message={`Hi ${author.name}! I saw your "${cat.label}" post on TourMate${post.section ? ` (${post.section.name})` : ""}.`}
          />
        </div>
      )}

      {!mine && (
        <div className="flex items-center justify-between gap-2">
          <ReportButton postId={post.id} />
          {isAdmin && (
            <button className="text-xs font-semibold text-red-600" onClick={remove} disabled={busy}>
              Delete (admin)
            </button>
          )}
        </div>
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
