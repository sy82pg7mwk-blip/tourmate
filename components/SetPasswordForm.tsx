"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "./AuthProvider";
import { ErrorBox, Field, errorText } from "./ui";

/** Choose a new password: after confirming the email, or after "Forgot password?". */
export function SetPasswordForm({ onCancel }: { onCancel?: () => void }) {
  const { email, passwordSet } = useAuth();
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [show, setShow] = useState(false);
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
    const { error } = await supabase().auth.updateUser({ password });
    setBusy(false);
    if (error) {
      const msg = errorText(error);
      setError(/should be different/i.test(msg) ? "This is already your password — choose a new one." : msg);
      return;
    }
    passwordSet();
  }

  return (
    <form onSubmit={submit} className="card space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Choose a password</h2>
        <p className="mt-1 text-sm text-gray-600">
          {email ? (
            <>
              Your email <b className="break-all text-gray-900">{email}</b> is confirmed. Choose a password to log in on any
              phone.
            </>
          ) : (
            "Choose a password to log in on any phone."
          )}
        </p>
      </div>
      <Field label="New password" hint="At least 6 characters">
        <input className="input" type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} minLength={6} required />
      </Field>
      <Field label="Repeat password">
        <input className="input" type={show ? "text" : "password"} autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} minLength={6} required />
      </Field>
      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> Show password
      </label>
      {error && <ErrorBox>{error}</ErrorBox>}
      <button className="btn-primary w-full" disabled={busy}>
        {busy ? "Saving…" : "Save password"}
      </button>
      {onCancel && (
        <button type="button" className="w-full text-center text-sm text-gray-500" onClick={onCancel}>
          Cancel
        </button>
      )}
    </form>
  );
}
