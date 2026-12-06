"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Section } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { Empty, ErrorBox, Field, Spinner, errorText } from "@/components/ui";

type Row = Section & { posts: { count: number }[] };

export default function HomePage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase()
      .from("sections")
      .select("*, posts(count)")
      .order("sort_order")
      .order("name");
    if (error) setError(errorText(error));
    setRows((data as Row[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Countries</h1>
        <p className="text-sm text-gray-500">Pick where you play — find a roommate, a taxi, a hitting partner or a stringer.</p>
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}
      {rows === null ? (
        <Spinner />
      ) : rows.length === 0 ? (
        <Empty>No countries yet.</Empty>
      ) : (
        <div className="space-y-3">
          {rows.map((s) => {
            const n = s.posts?.[0]?.count ?? 0;
            return (
              <Link
                key={s.id}
                href={`/country/${s.id}`}
                className="card flex items-center gap-4 transition hover:border-court-300 active:bg-gray-50"
              >
                <span className="text-4xl leading-none">{s.flag || "🎾"}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold">{s.name}</h2>
                  <p className="text-sm text-gray-500">
                    {n} {n === 1 ? "post" : "posts"} · Board & Chat
                  </p>
                </div>
                <span className="text-2xl text-gray-300">›</span>
              </Link>
            );
          })}
        </div>
      )}

      {profile?.is_admin && <AddSection onAdded={load} />}
    </div>
  );
}

/** Only visible to admins (profiles.is_admin = true). The database also checks it. */
function AddSection({ onAdded }: { onAdded: () => void }) {
  const [name, setName] = useState("");
  const [flag, setFlag] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const { error } = await supabase().from("sections").insert({ name: name.trim(), flag: flag.trim() || null });
    setSaving(false);
    if (error) {
      setError(errorText(error));
      return;
    }
    setName("");
    setFlag("");
    onAdded();
  }

  return (
    <form onSubmit={submit} className="card space-y-3 border-dashed border-court-300">
      <div className="flex items-center gap-2">
        <h2 className="font-semibold">Add a country</h2>
        <span className="chip bg-ball text-court-900">Admin</span>
      </div>
      <div className="grid grid-cols-[1fr_6rem] gap-3">
        <Field label="Name">
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} placeholder="e.g. Egypt" />
        </Field>
        <Field label="Flag">
          <input className="input text-center" value={flag} onChange={(e) => setFlag(e.target.value)} maxLength={16} placeholder="🇪🇬" />
        </Field>
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <button className="btn-primary w-full" disabled={saving}>
        {saving ? "Adding…" : "Add country"}
      </button>
    </form>
  );
}
