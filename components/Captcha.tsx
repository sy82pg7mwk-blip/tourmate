"use client";

import { useEffect, useImperativeHandle, useRef, useState } from "react";

/**
 * Cloudflare Turnstile — a free "are you human?" check that is usually invisible.
 * Turned on only when NEXT_PUBLIC_TURNSTILE_SITE_KEY is set (see README).
 * Supabase checks the token itself (Authentication → Attack Protection → CAPTCHA).
 */
export const CAPTCHA_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | null = null;
function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("no turnstile")));
      s.onerror = () => {
        loading = null;
        reject(new Error("Could not load the security check"));
      };
      document.head.appendChild(s);
    });
  }
  return loading;
}

export type CaptchaHandle = { reset: () => void };

export function Captcha({ onToken, ref }: { onToken: (token: string | null) => void; ref?: React.Ref<CaptchaHandle> }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const tokenCb = useRef(onToken);
  tokenCb.current = onToken;
  const [problem, setProblem] = useState<string | null>(null);

  useImperativeHandle(ref, () => ({
    reset: () => {
      tokenCb.current(null);
      if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
    },
  }));

  useEffect(() => {
    let cancelled = false;
    loadTurnstile()
      .then((t) => {
        if (cancelled || !box.current) return;
        widget.current = t.render(box.current, {
          sitekey: CAPTCHA_SITE_KEY,
          theme: "light",
          size: "flexible",
          appearance: "interaction-only", // invisible unless Cloudflare really needs a tap
          callback: (token: string) => {
            setProblem(null);
            tokenCb.current(token);
          },
          "expired-callback": () => tokenCb.current(null),
          "error-callback": () => {
            tokenCb.current(null);
            setProblem("The security check failed.");
            return true;
          },
        });
      })
      .catch(() => !cancelled && setProblem("Could not load the security check (check your internet or turn off an ad blocker)."));
    return () => {
      cancelled = true;
      if (widget.current && window.turnstile) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, []);

  return (
    <div>
      <div ref={box} />
      {problem && (
        <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          <span>{problem}</span>
          <button
            type="button"
            className="shrink-0 font-semibold underline"
            onClick={() => {
              setProblem(null);
              if (widget.current && window.turnstile) window.turnstile.reset(widget.current);
              else location.reload();
            }}
          >
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
