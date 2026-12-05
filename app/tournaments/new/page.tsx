"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { TOURNAMENT_CATEGORIES } from "@/lib/constants";
import { addDays, fmtRange } from "@/lib/format";
import type { Tournament } from "@/lib/types";
import { ErrorBox, Field, errorText } from "@/components/ui";

export default function NewTournamentPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("M15");
  const [otherCategory, setOtherCategory] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [similar, setSimilar] = useState<Tournament[] | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (end < start) {
      setError("End date must be after start date.");
      return;
    }
    const cat = category === "Other" ? otherCategory.trim() : category;
    if (!cat) {
      setError("Enter the category.");
      return;
    }
    setSaving(true);
    const sb = supabase();

    // Check for a duplicate first (same city, overlapping dates) — only once.
    if (similar === null) {
      const { data } = await sb
        .from("tournaments")
        .select("*")
        .ilike("city", city.trim())
        .lte("start_date", end)
        .gte("end_date", start)
        .limit(5);
      if (data && data.length > 0) {
        setSimilar(data as Tournament[]);
        setSaving(false);
        return;
      }
    }

    const { data, error } = await sb
      .from("tournaments")
      .insert({
        name: name.trim(),
        city: city.trim(),
        country: country.trim(),
        category: cat,
        start_date: start,
        end_date: end,
      })
      .select("id")
      .single();
    setSaving(false);
    if (error) {
      setError(errorText(error));
      return;
    }
    router.push(`/tournaments/${data.id}`);
  }

  return (
    <div className="space-y-4">
      <div>
        <Link href="/" className="text-sm text-court-700">
          ← Tournaments
        </Link>
        <h1 className="mt-1 text-2xl font-bold">Add a tournament</h1>
        <p className="text-sm text-gray-500">Please check the list first so we don&apos;t get duplicates.</p>
      </div>

      <form onSubmit={submit} className="card space-y-4">
        <Field label="Name" hint="e.g. M25 Antalya or ITF W15 Monastir">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={100} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="City">
            <input className="input" value={city} onChange={(e) => { setCity(e.target.value); setSimilar(null); }} required maxLength={60} />
          </Field>
          <Field label="Country">
            <input className="input" value={country} onChange={(e) => setCountry(e.target.value)} required maxLength={60} />
          </Field>
        </div>
        <Field label="Category">
          <div className="flex flex-wrap gap-2">
            {TOURNAMENT_CATEGORIES.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setCategory(c)}
                className={`chip px-3 py-1.5 text-sm ${category === c ? "bg-court-600 text-white" : "bg-white text-gray-700 ring-1 ring-gray-300"}`}
              >
                {c}
              </button>
            ))}
          </div>
        </Field>
        {category === "Other" && (
          <Field label="Category name" hint="e.g. J30, M15+H">
            <input className="input" value={otherCategory} onChange={(e) => setOtherCategory(e.target.value)} maxLength={20} />
          </Field>
        )}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date">
            <input
              className="input"
              type="date"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                setSimilar(null);
                if (!end && e.target.value) setEnd(addDays(e.target.value, 7));
              }}
              required
            />
          </Field>
          <Field label="End date">
            <input className="input" type="date" value={end} min={start || undefined} onChange={(e) => { setEnd(e.target.value); setSimilar(null); }} required />
          </Field>
        </div>

        {similar && similar.length > 0 && (
          <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm">
            <p className="font-medium text-amber-900">This tournament may already exist:</p>
            {similar.map((t) => (
              <Link key={t.id} href={`/tournaments/${t.id}`} className="block rounded-lg bg-white p-2 text-amber-900 underline">
                {t.category} · {t.name} · {t.city} · {fmtRange(t.start_date, t.end_date)}
              </Link>
            ))}
            <p className="text-amber-800">If it&apos;s a different one, press the button below again.</p>
          </div>
        )}

        {error && <ErrorBox>{error}</ErrorBox>}
        <button className="btn-primary w-full" disabled={saving}>
          {saving ? "Saving…" : similar ? "Create anyway" : "Create tournament"}
        </button>
      </form>
    </div>
  );
}
