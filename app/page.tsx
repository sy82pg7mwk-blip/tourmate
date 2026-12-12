"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Section } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { Oleg } from "@/components/Oleg";
import { homePhrases, olegSay } from "@/lib/oleg";
import { Empty, ErrorBox, Field, Spinner, errorText } from "@/components/ui";
import { Badge, useUnread } from "@/components/Unread";

type Row = Section & { posts: { count: number }[] };

export default function HomePage() {
  const { profile, isAnonymous } = useAuth();
  const isAdmin = Boolean(profile?.is_admin);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const { counts } = useUnread();

  const load = useCallback(async () => {
    const { data, error } = await supabase()
      .from("sections")
      .select("*, posts(count)")
      .order("sort_order")
      .order("country", { nullsFirst: true })
      .order("name");
    if (error) setError(errorText(error));
    setRows((data as Row[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!rows || !q) return rows ?? [];
    return rows.filter((s) => `${s.name} ${s.country ?? ""}`.toLowerCase().includes(q));
  }, [rows, query]);

  async function remove(s: Row) {
    const label = s.country ? `${s.name}, ${s.country}` : s.name;
    if (!confirm(`Delete "${label}"?\n\nAll its posts and chat messages will be deleted too. This cannot be undone.`)) return;
    const { error } = await supabase().from("sections").delete().eq("id", s.id);
    if (error) alert(errorText(error));
    else {
      olegSay("sad", `Goodbye, ${s.name} 👋`);
      load();
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Where are you playing?</h1>
        <p className="text-sm text-gray-500">
          Pick the tournament place — find a roommate, a taxi, a hitting partner or a stringer.
        </p>
      </div>

      <Oleg phrases={homePhrases(profile?.name)} />

      {isAnonymous && (
        <Link href="/profile" className="block rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          ⚠️ <b>Your account is not saved.</b> Add an email and password so you don&apos;t lose your profile →
        </Link>
      )}

      {rows && rows.length > 5 && (
        <input className="input" type="search" placeholder="Search place or country…" value={query} onChange={(e) => setQuery(e.target.value)} />
      )}

      {error && <ErrorBox>{error}</ErrorBox>}
      {rows === null ? (
        <Spinner />
      ) : filtered.length === 0 ? (
        <Empty>{query ? "Nothing found." : "No places yet."}</Empty>
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => {
            const n = s.posts?.[0]?.count ?? 0;
            return (
              <div key={s.id} className="card flex items-center gap-3 p-0">
                <Link href={`/place/${s.id}`} className="flex min-w-0 flex-1 items-center gap-4 rounded-2xl p-4 active:bg-gray-50">
                  <span className="text-4xl leading-none">{s.flag || "🎾"}</span>
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-lg font-semibold">{s.name}</h2>
                    <p className="truncate text-sm text-gray-500">
                      {s.country && `${s.country} · `}
                      {n} {n === 1 ? "post" : "posts"}
                    </p>
                  </div>
                  {counts[s.id] ? (
                    <span className="flex flex-col items-end text-[11px] font-semibold text-court-700">
                      💬 <Badge n={counts[s.id]} />
                    </span>
                  ) : (
                    !isAdmin && <span className="text-2xl text-gray-300">›</span>
                  )}
                </Link>
                {isAdmin && (
                  <button
                    onClick={() => remove(s)}
                    className="mr-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-red-500 hover:bg-red-50"
                    aria-label={`Delete ${s.name}`}
                    title="Delete"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
                    </svg>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isAdmin && <AddSection onAdded={load} />}
    </div>
  );
}

/** Only visible to admins (profiles.is_admin = true). The database also checks it. */
function AddSection({ onAdded }: { onAdded: () => void }) {
  const [name, setName] = useState("");
  const [country, setCountry] = useState("");
  const [flag, setFlag] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const { error } = await supabase()
      .from("sections")
      .insert({ name: name.trim(), country: country.trim() || null, flag: flag.trim() || null });
    setSaving(false);
    if (error) {
      setError(errorText(error));
      return;
    }
    olegSay("surprised", `${name.trim()}? Let's go! ✈️`);
    setName("");
    setCountry("");
    setFlag("");
    onAdded();
  }

  return (
    <form onSubmit={submit} className="card space-y-3 border-dashed border-court-300">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold">Add a place</h2>
        <span className="chip bg-ball text-court-900">Admin</span>
      </div>
      <Field label="Place / tournament" hint="City, club or tournament: e.g. Monastir, Antalya — Megasaray, Sharm El Sheikh">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} placeholder="e.g. Monastir" />
      </Field>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Field label="Country">
          <input className="input" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={60} placeholder="e.g. Tunisia" />
        </Field>
        <Field label="Flag">
          <input className="input text-center" value={flag} onChange={(e) => setFlag(e.target.value)} maxLength={16} placeholder="🇹🇳" />
        </Field>
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <button className="btn-primary w-full" disabled={saving}>
        {saving ? "Adding…" : "Add place"}
      </button>
    </form>
  );
}
