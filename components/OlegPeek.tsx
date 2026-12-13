"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { onOlegSay, peekPhrases, pick, ticklePhrases, timePhrase, type OlegMood, type OlegPhrase } from "@/lib/oleg";
import { OlegSvg, useOlegSettings, useTrick } from "./Oleg";

/**
 * How Oleg shows up:
 *  - side:   slides out from the left or right edge, tilted
 *  - tumble: rolls in from the edge doing a full spin
 *  - bottom: climbs out from behind the bottom bar
 *  - top:    hangs upside down from the top bar and swings
 *  - run:    runs across the screen after a tennis ball
 */
type Style = "side" | "tumble" | "bottom" | "top" | "run";

type Peek = {
  id: number;
  style: Style;
  side: "left" | "right";
  /** side/tumble: distance from the top in %, or null = just above the bottom bar.
   *  bottom/top: distance from the left in % */
  pos: number | null;
  text: string;
  mood: OlegMood;
};

const SHOW_MS = 4200;
const RUN_MS = 5200;
const SIZE = 70;

/** Some lines only make sense with one way of showing up */
const STYLE_LINES: Partial<Record<Style, OlegPhrase[]>> = {
  top: [
    { text: "Hanging out. Literally 🙃", mood: "laugh" },
    { text: "The view from up here is great! Who's on court 3? 👀", mood: "surprised" },
    { text: "Help, I'm stuck on the scoreboard 😵", mood: "dizzy" },
  ],
  bottom: [
    { text: "Did someone say practice? 👀", mood: "surprised" },
    { text: "Psst… down here! 👋", mood: "wink" },
  ],
  run: [
    { text: "Mine! Mine! MINE! 🎾", mood: "focus" },
    { text: "Wait for me, ball! 🏃", mood: "surprised" },
    { text: "Can't stop, I'm late for sign-in! ⏰", mood: "dizzy" },
  ],
  tumble: [
    { text: "Ta-daa! 🤸", mood: "cool" },
    { text: "Whoa… too many forehands today 💫", mood: "dizzy" },
  ],
};

function asLine(p: OlegPhrase): { text: string; mood: OlegMood } {
  return typeof p === "string" ? { text: p, mood: "happy" } : p;
}

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

let nextId = 1;

/**
 * Oleg showing up on the screen:
 *  - by himself every 1–2 minutes (can be turned off in Profile)
 *  - when something happens (olegSay(...) from anywhere in the app)
 * Tap him and he does a trick.
 */
export function OlegPeek() {
  const settings = useOlegSettings();
  const [peek, setPeek] = useState<Peek | null>(null);
  const [out, setOut] = useState(false);
  const [trick, play] = useTrick();
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hide = useCallback(() => {
    setOut(false);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setPeek(null), 650);
  }, []);

  const show = useCallback(
    (p: Omit<Peek, "id">, ms = SHOW_MS) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setOut(false);
      setPeek({ ...p, id: nextId++ });
      // next frames: move in
      requestAnimationFrame(() => requestAnimationFrame(() => setOut(true)));
      hideTimer.current = setTimeout(p.style === "run" ? () => setPeek(null) : hide, p.style === "run" ? RUN_MS : ms);
    },
    [hide]
  );

  // Reactions to what the player does
  useEffect(() => {
    if (!settings.react) return;
    return onOlegSay(({ mood, text }) => {
      const style: Style = reducedMotion() ? "side" : pick<Style>(["side", "side", "tumble", "bottom"]);
      show({ style, side: "right", pos: style === "bottom" ? 10 + Math.random() * 30 : null, mood, text }, 3500);
    });
  }, [settings.react, show]);

  // Peeks by himself
  useEffect(() => {
    if (!settings.peek) return;
    let t: ReturnType<typeof setTimeout>;
    const schedule = (first: boolean) => {
      const wait = first ? 30_000 + Math.random() * 20_000 : 70_000 + Math.random() * 70_000;
      t = setTimeout(() => {
        if (document.visibilityState === "visible" && !document.querySelector("input:focus, textarea:focus")) {
          const style: Style = reducedMotion() ? "side" : pick<Style>(["side", "side", "tumble", "bottom", "top", "run"]);
          const special = STYLE_LINES[style];
          const roll = Math.random();
          const line = asLine(
            special && roll < 0.45 ? pick(special) : roll < 0.6 ? timePhrase() : pick(peekPhrases)
          );
          const side = Math.random() < 0.5 ? "left" : "right";
          const pos = style === "bottom" || style === "top" ? 6 + Math.random() * 34 : 28 + Math.random() * 30;
          show({ style, side, pos, ...line });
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

  function tickle() {
    play();
    const line = asLine(pick(ticklePhrases));
    setPeek((p) => (p ? { ...p, ...line } : p));
    if (peek?.style === "run") return; // he keeps running
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(hide, 2000);
  }

  const oleg = (
    <span className={trick ?? ""} style={{ display: "inline-block" }}>
      <OlegSvg size={SIZE} mood={peek.mood} headband={settings.headband} />
    </span>
  );

  const bubbleCls = `pointer-events-auto max-w-[14rem] rounded-2xl border border-court-200 bg-white px-3 py-2 text-left text-sm leading-snug text-gray-800 shadow-lg transition-all duration-300 ${
    out ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
  }`;

  /* --- runs across the bottom after a ball --- */
  if (peek.style === "run") {
    const ltr = peek.side === "left";
    return (
      <div
        key={peek.id}
        className="pointer-events-none fixed inset-x-0 z-40 overflow-hidden"
        style={{ bottom: "calc(4.2rem + env(safe-area-inset-bottom))", height: 200 }}
      >
        <div
          className={`oleg-run absolute bottom-0 left-0 flex items-end gap-3 ${ltr ? "" : "flex-row-reverse"}`}
          style={{ "--run-ms": `${RUN_MS}ms`, animationDirection: ltr ? "normal" : "reverse" } as CSSProperties}
        >
          <div className="relative">
            <button type="button" onClick={tickle} className={`${bubbleCls} absolute bottom-full mb-1 w-max max-w-[12rem] ${ltr ? "left-0" : "right-0"}`}>
              {peek.text}
            </button>
            <button type="button" onClick={tickle} aria-label="Oleg" className="pointer-events-auto">
              <span className="oleg-run-step">
                <span style={{ display: "inline-block", transform: ltr ? undefined : "scaleX(-1)" }}>{oleg}</span>
              </span>
            </button>
          </div>
          <span className="oleg-ball mb-1" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="26" height="26">
              <circle cx="12" cy="12" r="11" fill="#d9f24a" stroke="#b5cc2e" strokeWidth="1" />
              <path d="M3.5 6.5 C9 9 9 15 3.5 17.5 M20.5 6.5 C15 9 15 15 20.5 17.5" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" />
            </svg>
          </span>
        </div>
      </div>
    );
  }

  /* --- climbs out from behind the bottom bar / hangs from the top bar --- */
  if (peek.style === "bottom" || peek.style === "top") {
    const top = peek.style === "top";
    return (
      <div
        className={`pointer-events-none fixed z-10 flex items-start ${top ? "flex-col" : "flex-col-reverse"}`}
        style={{
          left: `${peek.pos ?? 50}%`,
          ...(top
            ? { top: "calc(env(safe-area-inset-top) + 3.5rem)" }
            : { bottom: "calc(4rem + env(safe-area-inset-bottom))" }),
        }}
      >
        <button
          type="button"
          onClick={tickle}
          aria-label="Oleg"
          className="pointer-events-auto transition-transform duration-500"
          style={{
            transitionTimingFunction: "cubic-bezier(0.3, 1.5, 0.6, 1)",
            transform: top ? `translateY(${out ? "-22%" : "-110%"})` : `translateY(${out ? "28%" : "115%"})`,
          }}
        >
          {top ? <span className="oleg-swing">{oleg}</span> : oleg}
        </button>
        <button
          type="button"
          onClick={hide}
          className={`${bubbleCls} ${top ? "-mt-3 rounded-tl-sm" : "mb-1 rounded-bl-sm"} ml-6 w-max max-w-[12rem]`}
        >
          {peek.text}
        </button>
      </div>
    );
  }

  /* --- from the side: slides out, or tumbles in --- */
  const right = peek.side === "right";
  const tilt = right ? -16 : 16;
  const tumble = peek.style === "tumble";
  const hiddenX = right ? "115%" : "-115%";
  const shownX = right ? "38%" : "-38%";
  const hiddenRot = tumble ? tilt + (right ? 360 : -360) : tilt;

  return (
    <div
      className={`pointer-events-none fixed z-40 flex items-center gap-1 ${right ? "right-0 flex-row-reverse" : "left-0"}`}
      style={peek.pos === null ? { bottom: "calc(4.5rem + env(safe-area-inset-bottom))" } : { top: `${peek.pos}%` }}
    >
      <button
        type="button"
        onClick={tickle}
        aria-label="Oleg"
        className="pointer-events-auto transition-transform ease-out"
        style={{
          transitionDuration: tumble ? "800ms" : "400ms",
          transitionTimingFunction: tumble ? "cubic-bezier(0.25, 1.3, 0.5, 1)" : undefined,
          transform: `translateX(${out ? shownX : hiddenX}) rotate(${out ? tilt : hiddenRot}deg)`,
        }}
      >
        {oleg}
      </button>
      <button type="button" onClick={hide} className={`${bubbleCls} ${right ? "rounded-br-sm" : "rounded-bl-sm"}`}>
        {peek.text}
      </button>
    </div>
  );
}
