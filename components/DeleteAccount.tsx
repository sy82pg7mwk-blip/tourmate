"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "./AuthProvider";
import { ErrorBox, errorText } from "./ui";

/**
 * "Delete my account": removes the photo files, then calls the database
 * function delete_my_account() which deletes the account together with the
 * profile, posts, chat messages, reports and feedback.
 */
export function DeleteAccount() {
  const { userId } = useAuth();
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!userId) return;
    setBusy(true);
    setError(null);
    const sb = supabase();
    try {
      // remove my photos: profile pictures and photos sent in chats
      for (const bucket of ["avatars", "chat"]) {
        const storage = sb.storage.from(bucket);
        const { data: files } = await storage.list(userId, { limit: 1000 });
        if (files?.length) await storage.remove(files.map((f) => `${userId}/${f.name}`));
      }
      const { error } = await sb.rpc("delete_my_account");
      if (error) throw error;
      await sb.auth.signOut({ scope: "local" });
      location.href = "/";
    } catch (e) {
      const msg = errorText(e);
      setError(/could not find the function|schema cache/i.test(msg) ? "The database is not updated yet (update-launch.sql was not run in Supabase)." : msg);
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="w-full py-2 text-center text-sm text-red-600">
        Delete my account
      </button>
    );
  }

  return (
    <section className="card space-y-3 border-red-200 bg-red-50">
      <h2 className="font-semibold text-red-800">Delete my account</h2>
      <p className="text-sm text-red-800">
        This permanently deletes your profile, photo, posts and chat messages. It cannot be undone. Type <b>DELETE</b> to
        confirm.
      </p>
      <input className="input" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoCapitalize="characters" placeholder="DELETE" />
      {error && <ErrorBox>{error}</ErrorBox>}
      <div className="flex gap-2">
        <button type="button" className="btn-secondary flex-1" onClick={() => setOpen(false)} disabled={busy}>
          Cancel
        </button>
        <button type="button" className="btn flex-1 bg-red-600 text-white" onClick={remove} disabled={busy || confirmText.trim().toUpperCase() !== "DELETE"}>
          {busy ? "Deleting…" : "Delete forever"}
        </button>
      </div>
    </section>
  );
}
