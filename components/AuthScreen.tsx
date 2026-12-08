"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { siteUrl } from "@/lib/passwordFlag";
import { ErrorBox, Field, errorText } from "./ui";

type Mode = "signup" | "login";

/** First screen for new visitors: create an account or log in (email + password). */
export function AuthScreen() {
  const [mode, setMode] = useState<Mode>("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  /** email that still has to be confirmed (shows "Send the link again") */
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);

  async function resendConfirmation() {
    if (!unconfirmed) return;
    setError(null);
    setBusy(true);
    const { error } = await supabase().auth.resend({ type: "signup", email: unconfirmed, options: { emailRedirectTo: siteUrl() } });
    setBusy(false);
    if (error) setError(errorText(error));
    else setInfo(`Sent again to ${unconfirmed}. Check your inbox and the spam folder.`);
  }

  async function forgotPassword() {
    setError(null);
    setInfo(null);
    const e = email.trim();
    if (!e) {
      setError("Type your email above first, then tap “Forgot password?”.");
      return;
    }
    setBusy(true);
    const { error } = await supabase().auth.resetPasswordForEmail(e, { redirectTo: siteUrl() });
    setBusy(false);
    if (error) setError(errorText(error));
    else setInfo(`If ${e} has an account, we sent it a link to choose a new password.`);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setUnconfirmed(null);
    setBusy(true);
    const sb = supabase();
    try {
      if (mode === "signup") {
        const e = email.trim();
        const { data, error } = await sb.auth.signUp({ email: e, password, options: { emailRedirectTo: siteUrl() } });
        if (error) throw error;
        // With "Confirm email" ON, Supabase answers an already used email with an empty user
        if (data.user && data.user.identities?.length === 0) throw new Error("already registered");
        if (!data.session) {
          setInfo(`📩 We sent a link to ${e}. Open it to confirm your email — you will be logged in.`);
          setUnconfirmed(e);
          setMode("login");
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      }
    } catch (err) {
      const msg = errorText(err);
      if (/invalid login credentials/i.test(msg)) setError("Wrong email or password.");
      else if (/email not confirmed/i.test(msg)) {
        setError("Confirm your email first — open the link we sent you.");
        setUnconfirmed(email.trim());
      }
      else if (/already registered/i.test(msg)) setError("This email already has an account — tap “Log in”.");
      else setError(msg);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Welcome 👋</h1>
        <p className="mt-1 text-sm text-gray-600">
          Find a roommate, share a taxi, get a hitting partner or a stringer at ITF tournaments — and chat with other
          players at the same place.
        </p>
      </div>

      <div className="grid grid-cols-2 rounded-xl bg-gray-200 p-1 text-sm font-semibold">
        {(
          [
            ["signup", "Sign up"],
            ["login", "Log in"],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            className={`rounded-lg py-2 ${mode === v ? "bg-white shadow-sm" : "text-gray-600"}`}
            onClick={() => {
              setMode(v);
              setError(null);
            }}
          >
            {l}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="card space-y-4">
        <Field label="Email">
          <input
            className="input"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </Field>
        <Field label="Password" hint={mode === "signup" ? "At least 6 characters" : undefined}>
          <div className="relative">
            <input
              className="input pr-16"
              type={show ? "text" : "password"}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
            <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-3 text-sm font-medium text-court-700">
              {show ? "Hide" : "Show"}
            </button>
          </div>
        </Field>
        {error && <ErrorBox>{error}</ErrorBox>}
        {info && <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{info}</div>}
        <button className="btn-primary w-full py-3 text-base" disabled={busy}>
          {busy ? "Please wait…" : mode === "signup" ? "Create account" : "Log in"}
        </button>
        {unconfirmed && (
          <button type="button" className="btn-secondary w-full" disabled={busy} onClick={resendConfirmation}>
            Send the link again
          </button>
        )}
        {mode === "login" && (
          <button type="button" className="w-full text-center text-sm font-medium text-court-700" disabled={busy} onClick={forgotPassword}>
            Forgot password?
          </button>
        )}
        <p className="text-center text-xs text-gray-500">
          {mode === "signup"
            ? "Use the same email and password to log in on any phone."
            : "Log in with the email and password you used before."}
        </p>
      </form>
    </div>
  );
}
