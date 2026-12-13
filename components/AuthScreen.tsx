"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { CAPTCHA_SITE_KEY, Captcha, type CaptchaHandle } from "./Captcha";
import { LegalLinks } from "./LegalPage";
import { Oleg } from "./Oleg";
import { ErrorBox, Field, errorText } from "./ui";

type Mode = "signup" | "login";

/** First screen for new visitors: create an account or log in (email + password). */
export function AuthScreen() {
  const [mode, setMode] = useState<Mode>("signup");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  // "are you human?" check (only when the Turnstile key is set)
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const captcha = useRef<CaptchaHandle>(null);
  const waitingForCaptcha = Boolean(CAPTCHA_SITE_KEY) && !captchaToken;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    if (waitingForCaptcha) return;
    setBusy(true);
    const sb = supabase();
    const token = captchaToken ?? undefined;
    try {
      if (mode === "signup") {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { terms_accepted_at: new Date().toISOString() }, captchaToken: token },
        });
        if (error) throw error;
        if (!data.session) {
          // "Confirm email" is still ON in Supabase
          setInfo("Account created, but email confirmation is turned on. Check your inbox for a link, then log in.");
          setMode("login");
        }
      } else {
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken: token } });
        if (error) throw error;
      }
    } catch (err) {
      const msg = errorText(err);
      if (/invalid login credentials/i.test(msg)) setError("Wrong email or password.");
      else if (/already registered/i.test(msg)) setError("This email already has an account — tap “Log in”.");
      else if (/captcha/i.test(msg)) setError("The security check did not pass — please try again.");
      else setError(msg);
    } finally {
      setBusy(false);
      // a security-check token works only once — get a fresh one for the next try
      if (CAPTCHA_SITE_KEY) captcha.current?.reset();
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

      <Oleg
        phrases={[
          "Hi! I'm Oleg, your tour buddy 🥑",
          "Sign up — it takes 20 seconds!",
          "Already have an account? Tap “Log in”.",
        ]}
      />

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
        {mode === "signup" && (
          <label className="flex items-start gap-2 text-sm text-gray-700">
            <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-court-600" checked={agree} onChange={(e) => setAgree(e.target.checked)} required />
            <span>
              I&apos;m 16+ (or have my parent&apos;s permission) and I agree to the{" "}
              <Link href="/terms" className="text-court-700 underline">Terms</Link> and{" "}
              <Link href="/privacy" className="text-court-700 underline">Privacy Policy</Link>.
            </span>
          </label>
        )}
        {CAPTCHA_SITE_KEY && <Captcha ref={captcha} onToken={setCaptchaToken} />}
        {error && <ErrorBox>{error}</ErrorBox>}
        {info && <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{info}</div>}
        <button className="btn-primary w-full py-3 text-base" disabled={busy || waitingForCaptcha}>
          {busy ? "Please wait…" : waitingForCaptcha ? "Checking you're human…" : mode === "signup" ? "Create account" : "Log in"}
        </button>
        <p className="text-center text-xs text-gray-500">
          {mode === "signup"
            ? "Use the same email and password to log in on any phone."
            : "Log in with the email and password you used before."}
        </p>
      </form>
      <LegalLinks />
    </div>
  );
}
