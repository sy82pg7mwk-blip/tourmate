"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { olegSay } from "@/lib/oleg";
import { ErrorBox, errorText } from "./ui";

/** "Send feedback": goes to the feedback table, admins read it on /admin */
export function FeedbackCard() {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase().from("feedback").insert({ body: text.trim() });
    setBusy(false);
    if (error) {
      setError(errorText(error));
      return;
    }
    setText("");
    setSent(true);
    olegSay("love", "Thank you! We read every message 💚");
  }

  return (
    <form onSubmit={send} className="card space-y-3">
      <div>
        <h2 className="font-semibold">Send feedback 💬</h2>
        <p className="text-sm text-gray-500">Found a bug? Have an idea? Tell us — we read everything.</p>
      </div>
      <textarea
        className="input min-h-24"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          setSent(false);
        }}
        maxLength={2000}
        required
        placeholder="Your message…"
      />
      {error && <ErrorBox>{error}</ErrorBox>}
      {sent && <p className="text-sm font-medium text-court-700">Sent ✓ Thank you!</p>}
      <button className="btn-secondary w-full" disabled={busy || !text.trim()}>
        {busy ? "Sending…" : "Send feedback"}
      </button>
    </form>
  );
}
