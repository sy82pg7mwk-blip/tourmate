"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { setNeedsPasswordFlag, siteUrl } from "@/lib/passwordFlag";
import { useAuth } from "./AuthProvider";
import { ErrorBox, Field, errorText } from "./ui";

/**
 * For old accounts made without email. Step 1: the player enters an email and
 * Supabase sends a confirmation link to it. Step 2: after the link is opened,
 * the account becomes a normal one (same id — profile, posts, photo and admin
 * rights stay) and the player chooses a password (SetPasswordForm).
 * An email that was not confirmed is never attached to the account.
 */
export function SaveAccountForm() {
  const { pendingEmail, refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [changing, setChanging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const { error } = await supabase().auth.updateUser({ email: email.trim() }, { emailRedirectTo: siteUrl() });
    if (error) {
      setBusy(false);
      const msg = errorText(error);
      setError(/already (been )?registered|already exists/i.test(msg) ? "This email already has an account. Use another email." : msg);
      return;
    }
    setNeedsPasswordFlag(true);
    await refreshUser();
    setChanging(false);
    setBusy(false);
  }

  async function resend() {
    if (!pendingEmail) return;
    setError(null);
    setInfo(null);
    setBusy(true);
    const { error } = await supabase().auth.resend({ type: "email_change", email: pendingEmail, options: { emailRedirectTo: siteUrl() } });
    setBusy(false);
    if (error) setError(errorText(error));
    else setInfo("Sent again. Check your inbox and the spam folder.");
  }

  const waiting = pendingEmail && !changing;

  return (
    <div className="card space-y-4 border-amber-300 bg-amber-50">
      <div>
        <h2 className="font-semibold text-amber-900">⚠️ Your account is not saved</h2>
        <p className="mt-1 text-sm text-amber-900">
          Right now it lives only in this browser. Add your email to keep your profile, posts and photo — and to log in
          from any phone.
        </p>
      </div>

      {waiting ? (
        <div className="space-y-3">
          <p className="text-sm text-amber-900">
            📩 We sent a link to <b className="break-all">{pendingEmail}</b>. Open it to confirm your email — then you will
            choose a password.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn-secondary" disabled={busy} onClick={resend}>
              Send again
            </button>
            <button type="button" className="btn-secondary" onClick={() => setChanging(true)}>
              Other email
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={send} className="space-y-4">
          <Field label="Email" hint="We will send you a link to confirm it">
            <input className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </Field>
          <button className="btn-primary w-full" disabled={busy}>
            {busy ? "Sending…" : "Send confirmation link"}
          </button>
        </form>
      )}

      {error && <ErrorBox>{error}</ErrorBox>}
      {info && <p className="text-sm text-amber-900">{info}</p>}
    </div>
  );
}
