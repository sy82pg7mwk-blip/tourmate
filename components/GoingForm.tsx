"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { addDays } from "@/lib/format";
import type { Attendance, Tournament } from "@/lib/types";
import { ErrorBox, Field, errorText } from "./ui";

export function GoingForm({
  tournament,
  existing,
  onDone,
  onCancel,
}: {
  tournament: Tournament;
  existing?: Attendance | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [arrival, setArrival] = useState(existing?.arrival_date ?? addDays(tournament.start_date, -1));
  const [departure, setDeparture] = useState(existing?.departure_date ?? tournament.end_date);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (departure < arrival) {
      setError("Departure must be after arrival.");
      return;
    }
    setSaving(true);
    const sb = supabase();
    const { error } = existing
      ? await sb.from("attendances").update({ arrival_date: arrival, departure_date: departure }).eq("id", existing.id)
      : await sb.from("attendances").insert({ tournament_id: tournament.id, arrival_date: arrival, departure_date: departure });
    setSaving(false);
    if (error) setError(errorText(error));
    else onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Arrival">
          <input className="input" type="date" value={arrival} onChange={(e) => setArrival(e.target.value)} required />
        </Field>
        <Field label="Departure">
          <input className="input" type="date" value={departure} min={arrival} onChange={(e) => setDeparture(e.target.value)} required />
        </Field>
      </div>
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="flex gap-2">
        <button type="button" className="btn-secondary flex-1" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn-primary flex-1" disabled={saving}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}
