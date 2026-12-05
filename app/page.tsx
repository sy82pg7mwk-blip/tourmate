"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { todayISO } from "@/lib/format";
import type { Tournament } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { TournamentCard } from "@/components/TournamentCard";
import { Empty, ErrorBox, Spinner, errorText } from "@/components/ui";

type Row = Tournament & { attendances: { count: number }[] };

export default function TournamentsPage() {
  const { userId } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [showPast, setShowPast] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setRows(null);
      const sb = supabase();
      let q = sb.from("tournaments").select("*, attendances(count)");
      if (showPast) q = q.lt("end_date", todayISO()).order("start_date", { ascending: false });
      else q = q.gte("end_date", todayISO()).order("start_date", { ascending: true });
      const [{ data, error }, my] = await Promise.all([
        q.limit(500),
        sb.from("attendances").select("tournament_id").eq("user_id", userId!),
      ]);
      if (cancelled) return;
      if (error) setError(errorText(error));
      setRows((data as Row[]) ?? []);
      setMine(new Set((my.data ?? []).map((r: { tournament_id: string }) => r.tournament_id)));
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, showPast]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!rows) return [];
    if (!q) return rows;
    return rows.filter((t) => `${t.city} ${t.country} ${t.name} ${t.category}`.toLowerCase().includes(q));
  }, [rows, query]);

  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Tournaments</h1>
          <p className="text-sm text-gray-500">See who else is going and team up.</p>
        </div>
        <Link href="/tournaments/new" className="btn-primary shrink-0">
          + Add
        </Link>
      </div>

      <input
        className="input"
        type="search"
        placeholder="Search city or country…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="flex gap-2">
        {[
          { v: false, l: "Upcoming" },
          { v: true, l: "Past" },
        ].map((o) => (
          <button
            key={o.l}
            onClick={() => setShowPast(o.v)}
            className={`chip px-3 py-1 text-sm ${showPast === o.v ? "bg-court-600 text-white" : "bg-white text-gray-700 ring-1 ring-gray-300"}`}
          >
            {o.l}
          </button>
        ))}
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}
      {rows === null ? (
        <Spinner />
      ) : filtered.length === 0 ? (
        <Empty>
          {query ? "No tournaments match your search." : "No tournaments yet."}
          <div className="mt-3">
            <Link href="/tournaments/new" className="btn-primary">
              Add a tournament
            </Link>
          </div>
        </Empty>
      ) : (
        <div className="space-y-3">
          {filtered.map((t) => (
            <TournamentCard key={t.id} t={t} going={mine.has(t.id)} goingCount={t.attendances?.[0]?.count ?? 0} />
          ))}
        </div>
      )}
    </div>
  );
}
