"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { olegSay } from "@/lib/oleg";
import { errorText } from "./ui";

const REASONS = ["Spam", "Scam / fraud", "Offensive", "Fake profile", "Other"];

/** "Report" link under someone else's post or chat message. Admins see reports on /admin. */
export function ReportButton({ postId, messageId, className = "" }: { postId?: string; messageId?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");

  async function send(reason: string) {
    setState("sending");
    const { error } = await supabase()
      .from("reports")
      .insert({ post_id: postId ?? null, message_id: messageId ?? null, reason });
    if (error && error.code !== "23505") {
      setState("idle");
      alert(errorText(error));
      return;
    }
    setState("done");
    setOpen(false);
    olegSay("focus", "Thanks! An admin will check it 🕵️");
  }

  if (state === "done") return <span className={`text-xs text-gray-400 ${className}`}>Reported ✓</span>;

  return (
    <span className={`inline-flex flex-wrap items-center gap-1 ${className}`}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="text-xs text-gray-400 hover:text-red-600">
        {open ? "Cancel" : "Report"}
      </button>
      {open &&
        REASONS.map((r) => (
          <button
            key={r}
            type="button"
            disabled={state === "sending"}
            onClick={() => send(r)}
            className="chip bg-red-50 text-red-700 ring-1 ring-red-200"
          >
            {r}
          </button>
        ))}
    </span>
  );
}
