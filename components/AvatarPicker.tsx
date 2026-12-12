"use client";

import { useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { compressAvatar } from "@/lib/image";
import { olegSay } from "@/lib/oleg";
import { Avatar } from "./Avatar";
import { errorText } from "./ui";

/**
 * Lets the player pick a photo (gallery or camera), compresses it and uploads
 * it to Supabase Storage: avatars/<user id>/<time>.jpg. Returns the public URL.
 */
export function AvatarPicker({
  userId,
  name,
  url,
  onChange,
}: {
  userId: string;
  name: string;
  url: string | null;
  onChange: (url: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const blob = await compressAvatar(file);
      const path = `${userId}/${Date.now()}.jpg`;
      const storage = supabase().storage.from("avatars");
      const { error } = await storage.upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw error;
      // remove older photos of this player
      const { data: old } = await storage.list(userId);
      const stale = (old ?? []).map((f) => `${userId}/${f.name}`).filter((p) => p !== path);
      if (stale.length) await storage.remove(stale);
      onChange(storage.getPublicUrl(path).data.publicUrl);
      olegSay("love", "What a photo! 😍 Now press Save");
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-4">
      <button type="button" onClick={() => input.current?.click()} className="relative" aria-label="Change photo">
        <Avatar name={name || "?"} url={url} size={72} />
        <span className="absolute -right-1 -bottom-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-court-600 text-sm text-white">
          📷
        </span>
      </button>
      <div className="space-y-1 text-sm">
        <button type="button" className="font-semibold text-court-700" onClick={() => input.current?.click()} disabled={busy}>
          {busy ? "Uploading…" : url ? "Change photo" : "Add photo"}
        </button>
        {url && !busy && (
          <button type="button" className="block text-gray-500" onClick={() => onChange(null)}>
            Remove photo
          </button>
        )}
        {error && <p className="text-red-600">{error}</p>}
      </div>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={pick} />
    </div>
  );
}
