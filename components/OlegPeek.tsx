"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { onOlegSay, peekPhrases, pick, type OlegMood } from "@/lib/oleg";
import { OlegSvg, useOlegSettings } from "./Oleg";

type Peek = {
  side: "left" | "right";
  /** distance from the top of the screen in %, or null = just above the bottom bar */
  top: number | null;
  text: string;
  mood: OlegMood;
};

const SHOW_MS = 4200;

/**
 * Oleg peeking out from the edge of the screen:
 *  - by himself every 1–2 minutes (can be turned off in Profile)
 *  - when something happens (olegSay(...) from anywhere in the app)
 */
export function OlegPeek() {
  const settings = useOlegSettings();
  const [peek, setPeek] = useState<Peek | null>(null);
  const [out, setOut] = useState(false);
  const [hop, setHop] = useState(false);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    setOut(false);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setPeek(null), 400);
  }, []);

  const show = useCallback(
    (p: Peek, ms = SHOW_MS) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setPeek(p);
      // next frame: slide in
      requestAnimationFrame(() => requestAnimationFrame(() => setOut(true)));
      hideTimer.current = setTimeout(hide, ms);
    },
    [hide]
  );

  // Reactions to what the player does
  useEffect(() => {
    if (!settings.react) return;
    return onOlegSay(({ mood, text }) => show({ side: "right", top: null, mood, text }, 3500));
  }, [settings.react, show]);

  // Random peeks
  useEffect(() => {
    if (!settings.peek) return;
    let t: ReturnType<typeof setTimeout>;
    const schedule = (first: boolean) => {
      const wait = first ? 30_000 + Math.random() * 20_000 : 70_000 + Math.random() * 70_000;
      t = setTimeout(() => {
        if (document.visibilityState === "visible" && !document.querySelector("input:focus, textarea:focus")) {
          const ph = pick(peekPhrases);
          const p = typeof ph === "string" ? { text: ph, mood: "happy" as OlegMood } : ph;
          show({ side: Math.random() < 0.5 ? "left" : "right", top: 28 + Math.random() * 30, ...p });
        }
        schedule(false);
      }, wait);
    };
    schedule(true);
    return () => clearTimeout(t);
  }, [settings.peek, show]);

  useEffect(() => () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  if (!peek) return null;

  const right = peek.side === "right";
  const tilt = right ? -16 : 16;
  const hiddenX = right ? "115%" : "-115%";
  const shownX = right ? "38%" : "-38%";

  function tickle() {
    setHop(true);
    setTimeout(() => setHop(false), 450);
    setPeek((p) => (p ? { ...p, mood: "laugh", text: "Hehe, that tickles! 🥑" } : p));
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(hide, 1600);
  }

  return (
    <div
      className={`pointer-events-none fixed z-40 flex items-center gap-1 ${right ? "right-0 flex-row-reverse" : "left-0"}`}
      style={peek.top === null ? { bottom: "calc(4.5rem + env(safe-area-inset-bottom))" } : { top: `${peek.top}%` }}
    >
      <button
        type="button"
        onClick={tickle}
        aria-label="Oleg"
        className="pointer-events-auto transition-transform duration-400 ease-out"
        style={{ transform: `translateX(${out ? shownX : hiddenX}) rotate(${tilt}deg)` }}
      >
        <span className={hop ? "oleg-hop" : ""} style={{ display: "inline-block" }}>
          <OlegSvg size={70} mood={peek.mood} headband={settings.headband} ring={false} />
        </span>
      </button>
      <button
        type="button"
        onClick={hide}
        className={`pointer-events-auto max-w-[14rem] rounded-2xl border border-court-200 bg-white px-3 py-2 text-left text-sm leading-snug text-gray-800 shadow-lg transition-all duration-300 ${
          out ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        } ${right ? "rounded-br-sm" : "rounded-bl-sm"}`}
      >
        {peek.text}
      </button>
    </div>
  );
}
