"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { olegSay } from "@/lib/oleg";
import { POST_CATEGORIES } from "@/lib/constants";
import type { PostCategory } from "@/lib/types";
import { ErrorBox, Field, errorText } from "./ui";

const placeholders: Record<PostCategory, string> = {
  roommate: "Looking for a roommate, arriving Sunday, budget ~25€/night…",
  transfer: "Landing at the airport on Sat 14:30, anyone to share a taxi?",
  practice: "Looking for a hitting partner tomorrow morning, UTR 11…",
  stringing: "Need a stringer — Luxilon Alu 4G at 24 kg. Or: I string, 10€.",
  bring_sell: "Can someone bring 2 sets of RPM Blast from Spain? / Selling new overgrips…",
};

export function PostForm({
  sectionId,
  initialCategory,
  onDone,
  onCancel,
}: {
  sectionId: string;
  initialCategory?: PostCategory;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState<PostCategory>(initialCategory ?? "roommate");
  const [body, setBody] = useState("");
  const [date, setDate] = useState("");
  const [price, setPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const { error } = await supabase()
      .from("posts")
      .insert({
        section_id: sectionId,
        category,
        body: body.trim(),
        event_date: date || null,
        price: price.trim() || null,
      });
    setSaving(false);
    if (error) setError(errorText(error));
    else {
      olegSay("laugh", "Great post! Someone will text you soon 🎾");
      onDone();
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4 border-court-300">
      <h3 className="font-semibold">New post</h3>
      <div className="flex flex-wrap gap-2">
        {POST_CATEGORIES.map((c) => (
          <button
            type="button"
            key={c.value}
            onClick={() => setCategory(c.value)}
            className={`chip px-3 py-1.5 text-sm ${category === c.value ? "bg-court-600 text-white" : "bg-white text-gray-700 ring-1 ring-gray-300"}`}
          >
            {c.emoji} {c.label}
          </button>
        ))}
      </div>
      <p className="-mt-2 text-xs text-gray-500">{POST_CATEGORIES.find((c) => c.value === category)?.hint}</p>
      <Field label="Text">
        <textarea
          className="input min-h-28"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          required
          maxLength={1000}
          placeholder={placeholders[category]}
        />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date (optional)">
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Price (optional)">
          <input className="input" value={price} onChange={(e) => setPrice(e.target.value)} maxLength={30} placeholder="e.g. 20€" />
        </Field>
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="flex gap-2">
        <button type="button" className="btn-secondary flex-1" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn-primary flex-1" disabled={saving}>
          {saving ? "Posting…" : "Post"}
        </button>
      </div>
    </form>
  );
}
