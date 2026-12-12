"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { timeAgo } from "@/lib/format";
import { olegSay, parseSticker } from "@/lib/oleg";
import { useAuth } from "@/components/AuthProvider";
import { Empty, ErrorBox, Spinner, errorText } from "@/components/ui";

type Person = { id: string; name: string; country: string } | null;

type Report = {
  id: string;
  reason: string;
  created_at: string;
  reporter: Person;
  post: { id: string; body: string; category: string; section: { id: string; name: string } | null; author: Person } | null;
  message: { id: string; body: string; image_url?: string | null; thread_id?: string | null; section: { id: string; name: string } | null; author: Person } | null;
};

type Feedback = { id: string; body: string; created_at: string; author: Person };

const P = "id,name,country";

/** Admin only: reported posts / chat messages and players' feedback */
export default function AdminPage() {
  const { profile } = useAuth();
  const [tab, setTab] = useState<"reports" | "feedback">("reports");
  const [reports, setReports] = useState<Report[] | null>(null);
  const [feedback, setFeedback] = useState<Feedback[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const sb = supabase();
    const [r, f] = await Promise.all([
      sb
        .from("reports")
        .select(
          `id, reason, created_at, reporter:profiles(${P}),
           post:posts(id, body, category, section:sections(id,name), author:profiles(${P})),
           message:messages(*, section:sections(id,name), author:profiles(${P}))`
        )
        .order("created_at", { ascending: false }),
      sb.from("feedback").select(`id, body, created_at, author:profiles(${P})`).order("created_at", { ascending: false }),
    ]);
    const err = r.error || f.error;
    if (err) {
      const msg = errorText(err);
      setError(/does not exist|schema cache|could not find/i.test(msg) ? "The database is not updated yet (run update-launch.sql in Supabase)." : msg);
    }
    setReports((r.data as unknown as Report[]) ?? []);
    setFeedback((f.data as unknown as Feedback[]) ?? []);
  }, []);

  useEffect(() => {
    if (profile?.is_admin) load();
  }, [profile?.is_admin, load]);

  if (!profile?.is_admin) return <Empty>This page is for admins only.</Empty>;

  async function deleteContent(r: Report) {
    if (!confirm("Delete this content for everyone?")) return;
    const sb = supabase();
    const { error } = r.post
      ? await sb.from("posts").delete().eq("id", r.post.id)
      : await sb.from("messages").delete().eq("id", r.message!.id);
    if (error) alert(errorText(error));
    else {
      olegSay("focus", "Cleaned up! 🧹");
      load();
    }
  }

  async function dismiss(table: "reports" | "feedback", id: string) {
    const { error } = await supabase().from(table).delete().eq("id", id);
    if (error) alert(errorText(error));
    else load();
  }

  return (
    <div className="space-y-4">
      <Link href="/profile" className="text-sm text-court-700">
        ← Profile
      </Link>
      <h1 className="text-2xl font-bold">🛡️ Moderation</h1>

      <div className="grid grid-cols-2 rounded-xl bg-gray-200 p-1 text-sm font-semibold">
        <button className={`rounded-lg py-2 ${tab === "reports" ? "bg-white shadow-sm" : "text-gray-600"}`} onClick={() => setTab("reports")}>
          Reports ({reports?.length ?? "…"})
        </button>
        <button className={`rounded-lg py-2 ${tab === "feedback" ? "bg-white shadow-sm" : "text-gray-600"}`} onClick={() => setTab("feedback")}>
          Feedback ({feedback?.length ?? "…"})
        </button>
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}

      {tab === "reports" &&
        (reports === null ? (
          <Spinner />
        ) : reports.length === 0 ? (
          <Empty>No reports. All clean 🎾</Empty>
        ) : (
          reports.map((r) => {
            const c = r.post ?? r.message;
            const sticker = r.message ? parseSticker(r.message.body) : null;
            return (
              <div key={r.id} className="card space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="chip bg-red-100 text-red-800">{r.reason}</span>
                  <span className="chip bg-gray-100 text-gray-700">{r.post ? "Post" : r.message?.thread_id ? "Private message" : "Chat message"}</span>
                  {c?.section && <span className="text-gray-500">{c.section.name}</span>}
                  <span className="ml-auto text-gray-400">{timeAgo(r.created_at)}</span>
                </div>
                {r.message?.image_url && <img src={r.message.image_url} alt="Reported photo" className="max-h-60 rounded-xl" />}
                <p className="rounded-xl bg-gray-50 p-3 text-sm break-words whitespace-pre-wrap">
                  {c ? (sticker ? `[Oleg sticker: ${sticker}]` : c.body || "(photo)") : "(already deleted)"}
                </p>
                <p className="text-xs text-gray-500">
                  Author: <b>{c?.author?.name ?? "—"}</b> ({c?.author?.country ?? "—"}) · reported by {r.reporter?.name ?? "—"}
                </p>
                <div className="flex gap-2">
                  <button className="btn-secondary flex-1" onClick={() => dismiss("reports", r.id)}>
                    Keep (dismiss)
                  </button>
                  {c && (
                    <button className="btn flex-1 bg-red-600 text-white" onClick={() => deleteContent(r)}>
                      Delete content
                    </button>
                  )}
                </div>
              </div>
            );
          })
        ))}

      {tab === "feedback" &&
        (feedback === null ? (
          <Spinner />
        ) : feedback.length === 0 ? (
          <Empty>No feedback yet.</Empty>
        ) : (
          feedback.map((f) => (
            <div key={f.id} className="card space-y-2">
              <div className="flex items-center text-xs text-gray-500">
                <b className="text-gray-800">{f.author?.name ?? "—"}</b>
                <span className="ml-1">({f.author?.country ?? "—"})</span>
                <span className="ml-auto">{timeAgo(f.created_at)}</span>
              </div>
              <p className="text-sm break-words whitespace-pre-wrap">{f.body}</p>
              <button className="text-xs text-gray-400" onClick={() => dismiss("feedback", f.id)}>
                Mark as done (delete)
              </button>
            </div>
          ))
        ))}
    </div>
  );
}
