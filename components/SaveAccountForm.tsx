"use client";

import Link from "next/link";
import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { olegSay } from "@/lib/oleg";
import { useAuth } from "./AuthProvider";
import { ErrorBox, Field, errorText } from "./ui";

/**
 * For old accounts made without email: adds email + password to the SAME account
 * (profile, posts, photo and admin rights stay). Uses the database function
 * public.save_anonymous_account (see supabase/save-account.sql).
 */
export function SaveAccountForm() {
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [show, setShow] = useState(false);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password !== password2) {
      setError("Passwords don't match.");
      return;
    }
    setBusy(true);
    const { error } = await supabase().rpc("save_anonymous_account", { p_email: email.trim(), p_password: password });
    if (error) {
      setBusy(false);
      const msg = errorText(error);
      setError(
        /could not find the function|schema cache/i.test(msg)
          ? "The database is not updated yet (save-account.sql was not run in Supabase)."
          : msg
      );
      return;
    }
    // remember when the player accepted the Terms (stored in their account, no email is sent)
    await supabase().auth.updateUser({ data: { terms_accepted_at: new Date().toISOString() } });
    await refreshUser();
    setBusy(false);
    olegSay("laugh", "Account saved! Now you'll never lose me 🥹");
  }

  return (
    <form onSubmit={submit} className="card space-y-4 border-amber-300 bg-amber-50">
      <div>
        <h2 className="font-semibold text-amber-900">⚠️ Your account is not saved</h2>
        <p className="mt-1 text-sm text-amber-900">
          Right now it lives only in this browser. Add an email and password to keep your profile, posts and photo — and to
          log in from any phone.
        </p>
      </div>
      <Field label="Email">
        <input className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </Field>
      <Field label="Password" hint="At least 6 characters">
        <input className="input" type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
      </Field>
      <Field label="Repeat password">
        <input className="input" type={show ? "text" : "password"} autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} minLength={6} required />
      </Field>
      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password
      </label>
      <label className="flex items-start gap-2 text-sm text-gray-700">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-court-600" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
        <span>
          I&apos;m 16+ (or have my parent&apos;s permission) and I agree to the{" "}
          <Link href="/terms" className="text-court-700 underline">Terms</Link> and{" "}
          <Link href="/privacy" className="text-court-700 underline">Privacy Policy</Link>.
        </span>
      </label>
      {error && <ErrorBox>{error}</ErrorBox>}
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? "Saving…" : "Save my account"}
      </button>
    </form>
  );
}
