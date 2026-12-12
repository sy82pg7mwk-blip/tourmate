"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { olegSay } from "@/lib/oleg";
import type { Profile, Tour } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { AvatarPicker } from "./AvatarPicker";
import { ErrorBox, Field, errorText } from "./ui";

export function ProfileForm({ onSaved, submitLabel = "Save" }: { onSaved?: () => void; submitLabel?: string }) {
  const { userId, profile, refreshProfile } = useAuth();
  const [name, setName] = useState(profile?.name ?? "");
  const [country, setCountry] = useState(profile?.country ?? "");
  const [tour, setTour] = useState<Tour>(profile?.tour ?? "men");
  const [whatsapp, setWhatsapp] = useState(profile?.whatsapp ?? "");
  const [telegram, setTelegram] = useState(profile?.telegram ?? "");
  const [instagram, setInstagram] = useState(profile?.instagram ?? "");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(profile?.avatar_url ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (!whatsapp.trim() && !telegram.trim() && !instagram.trim()) {
      setError("Add at least one contact: WhatsApp, Telegram or Instagram.");
      return;
    }
    if (!userId) return;
    setSaving(true);
    const row: Omit<Profile, "id" | "is_admin"> = {
      name: name.trim(),
      country: country.trim(),
      tour,
      whatsapp: whatsapp.trim() || null,
      telegram: telegram.trim() || null,
      instagram: instagram.trim() || null,
      avatar_url: avatarUrl,
    };
    // "is_admin" is never sent: players cannot change it (only you, in Supabase).
    const { error } = profile
      ? await supabase().from("profiles").update(row).eq("id", userId)
      : await supabase().from("profiles").insert({ id: userId, ...row });
    setSaving(false);
    if (error) {
      setError(errorText(error));
      return;
    }
    await refreshProfile();
    if (profile) olegSay("cool", "Looking good! 😎");
    else olegSay("love", `Welcome to the tour, ${row.name.split(" ")[0]}! 🥑`);
    setSaved(true);
    onSaved?.();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {userId && <AvatarPicker userId={userId} name={name} url={avatarUrl} onChange={setAvatarUrl} />}
      {profile && avatarUrl !== (profile.avatar_url ?? null) && (
        <p className="-mt-2 text-xs font-medium text-amber-700">Press “Save” below to keep the new photo.</p>
      )}
      <Field label="Name">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} placeholder="e.g. Alex Petrov" />
      </Field>
      <Field label="Country">
        <input className="input" value={country} onChange={(e) => setCountry(e.target.value)} required maxLength={60} placeholder="e.g. Spain" />
      </Field>
      <div>
        <span className="mb-1 block text-sm font-medium text-gray-700">Tour</span>
        <div className="grid grid-cols-2 gap-2">
          {(["men", "women"] as Tour[]).map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setTour(t)}
              className={`btn border ${tour === t ? "border-court-600 bg-court-50 text-court-700" : "border-gray-300 bg-white text-gray-700"}`}
            >
              {t === "men" ? "Men's (M)" : "Women's (W)"}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-court-50 p-3 text-sm text-court-800">
        Contacts — add <b>at least one</b>. Other players will use them to message you.
      </div>
      <Field label="WhatsApp" hint="Phone number with country code, e.g. +34 612 345 678">
        <input className="input" type="tel" inputMode="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} maxLength={30} placeholder="+34 612 345 678" />
      </Field>
      <Field label="Telegram" hint="Your username, e.g. @alex_tennis">
        <input className="input" value={telegram} onChange={(e) => setTelegram(e.target.value)} maxLength={40} placeholder="@username" autoCapitalize="none" autoCorrect="off" />
      </Field>
      <Field label="Instagram" hint="Your username, e.g. @alex.tennis">
        <input className="input" value={instagram} onChange={(e) => setInstagram(e.target.value)} maxLength={40} placeholder="@username" autoCapitalize="none" autoCorrect="off" />
      </Field>

      {error && <ErrorBox>{error}</ErrorBox>}
      {saved && !onSaved && <div className="text-sm font-medium text-court-700">Saved ✓</div>}
      <button className="btn-primary w-full" disabled={saving}>
        {saving ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
