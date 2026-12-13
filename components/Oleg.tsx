"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { DEFAULT_OLEG, OLEG_MOODS, OLEG_TRICKS, loadOleg, pick, type OlegMood, type OlegPhrase, type OlegSettings, type OlegTrick } from "@/lib/oleg";

/** Oleg's settings on this phone; updates live when changed in Profile */
export function useOlegSettings(): OlegSettings {
  const [s, setS] = useState<OlegSettings>(DEFAULT_OLEG);
  useEffect(() => {
    const read = () => setS(loadOleg());
    read();
    window.addEventListener("oleg:settings", read);
    return () => window.removeEventListener("oleg:settings", read);
  }, []);
  return s;
}

/* ---------- face parts ---------- */

const INK = "#1f1f1f";

function DotEyes({ y = 70, r = 4.6 }: { y?: number; r?: number }) {
  return (
    <g className="oleg-blink">
      <circle cx="47" cy={y} r={r} fill={INK} />
      <circle cx="73" cy={y} r={r} fill={INK} />
      <circle cx="48.4" cy={y - 1.4} r={r * 0.28} fill="#fff" />
      <circle cx="74.4" cy={y - 1.4} r={r * 0.28} fill="#fff" />
    </g>
  );
}

function arc(d: string, w = 2.6) {
  return <path d={d} stroke={INK} strokeWidth={w} strokeLinecap="round" fill="none" />;
}

function Heart({ cx, cy, s = 1 }: { cx: number; cy: number; s?: number }) {
  return (
    <path
      transform={`translate(${cx} ${cy}) scale(${s})`}
      d="M0 5 C-7 0 -7 -6 -3.5 -6 C-1.5 -6 0 -4.5 0 -3 C0 -4.5 1.5 -6 3.5 -6 C7 -6 7 0 0 5 Z"
      fill="#e0245e"
    />
  );
}

function Face({ mood }: { mood: OlegMood }) {
  switch (mood) {
    case "wink":
      return (
        <>
          {arc("M42 71 Q47 66 52 71")}
          <circle cx="73" cy="70" r="4.6" fill={INK} />
          <circle cx="74.4" cy="68.6" r="1.3" fill="#fff" />
          {arc("M48 82 Q60 93 72 82")}
          <path d="M60 88 Q64 93 67 87" fill="#f07c8c" />
        </>
      );
    case "laugh":
      return (
        <>
          {arc("M42 72 Q47 65 52 72")}
          {arc("M68 72 Q73 65 78 72")}
          <path d="M46 80 Q60 100 74 80 Z" fill="#5a1a10" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
          <path d="M53 90 Q60 96 67 90 Q60 87 53 90 Z" fill="#f07c8c" />
        </>
      );
    case "surprised":
      return (
        <>
          {arc("M41 60 Q47 56 53 60", 2.2)}
          {arc("M67 60 Q73 56 79 60", 2.2)}
          <DotEyes r={5.8} />
          <ellipse cx="60" cy="87" rx="5" ry="6.5" fill="#5a1a10" stroke={INK} strokeWidth="2" />
        </>
      );
    case "sad":
      return (
        <>
          {arc("M41 61 L52 64", 2.2)}
          {arc("M79 61 L68 64", 2.2)}
          <DotEyes y={71} />
          {arc("M50 89 Q60 81 70 89")}
          <path d="M77 76 Q74 82 77 84 Q80 82 77 76 Z" fill="#7cc4f2" />
        </>
      );
    case "love":
      return (
        <>
          <Heart cx={47} cy={70} s={1.15} />
          <Heart cx={73} cy={70} s={1.15} />
          {arc("M48 82 Q60 93 72 82")}
        </>
      );
    case "cool":
      return (
        <>
          <path d="M36 64 H57 V70 Q57 77 50 77 H43 Q36 77 36 70 Z" fill={INK} />
          <path d="M63 64 H84 V70 Q84 77 77 77 H70 Q63 77 63 70 Z" fill={INK} />
          <path d="M57 66 H63" stroke={INK} strokeWidth="2.5" />
          <path d="M40 66 L46 66" stroke="#fff" strokeWidth="1.5" opacity="0.6" />
          <path d="M67 66 L73 66" stroke="#fff" strokeWidth="1.5" opacity="0.6" />
          {arc("M50 85 Q63 91 72 82")}
        </>
      );
    case "sleepy":
      return (
        <>
          {arc("M42 70 Q47 74 52 70")}
          {arc("M68 70 Q73 74 78 70")}
          <ellipse cx="60" cy="87" rx="3" ry="3.5" fill="#5a1a10" />
          <text x="86" y="34" fontSize="12" fontWeight="700" fill="#5b6b8c" fontFamily="sans-serif">z</text>
          <text x="95" y="24" fontSize="9" fontWeight="700" fill="#5b6b8c" fontFamily="sans-serif">z</text>
        </>
      );
    case "focus":
      return (
        <>
          {arc("M40 60 L53 65", 2.6)}
          {arc("M80 60 L67 65", 2.6)}
          <DotEyes y={71} r={4.2} />
          {arc("M51 86 Q60 84 69 86")}
          <path d="M30 64 Q27 70 30 72 Q33 70 30 64 Z" fill="#7cc4f2" />
        </>
      );
    case "angry":
      return (
        <>
          {arc("M39 59 L53 66", 3)}
          {arc("M81 59 L67 66", 3)}
          <DotEyes y={71} r={4.2} />
          <rect x="49" y="83" width="22" height="7" rx="3" fill="#fff" stroke={INK} strokeWidth="2" />
          <path d="M54.5 83 V90 M60 83 V90 M65.5 83 V90" stroke={INK} strokeWidth="1.2" />
          <g stroke="#e05a4a" strokeWidth="2.2" strokeLinecap="round" fill="none">
            <path d="M88 30 Q92 26 90 21" />
            <path d="M95 34 Q100 31 99 25" />
          </g>
        </>
      );
    case "dizzy":
      return (
        <>
          <path d="M47 70 m-1 0 a1 1 0 1 1 2 0 a2.5 2.5 0 1 1 -5 0 a4 4 0 1 1 8 0" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
          <path d="M73 70 m-1 0 a1 1 0 1 1 2 0 a2.5 2.5 0 1 1 -5 0 a4 4 0 1 1 8 0" stroke={INK} strokeWidth="2" fill="none" strokeLinecap="round" />
          {arc("M48 86 Q52 82 56 86 Q60 90 64 86 Q68 82 72 86", 2.4)}
          <g fill="#f5c400">
            <path d="M30 28 l2 4 4 1 -4 1 -2 4 -2 -4 -4 -1 4 -1 z" />
            <path d="M90 22 l1.6 3.2 3.2 .8 -3.2 .8 -1.6 3.2 -1.6 -3.2 -3.2 -.8 3.2 -.8 z" />
          </g>
        </>
      );
    case "happy":
    default:
      return (
        <>
          <DotEyes />
          {arc("M48 82 Q60 93 72 82")}
        </>
      );
  }
}

/**
 * Oleg — the TourMate mascot: a plush avocado with a tennis headband.
 * `mood` changes his face. `headband` is the colour of the stripe — the start
 * of future customisation (outfits, rackets, caps…).
 */
export function OlegSvg({
  size = 64,
  mood = "happy",
  headband = "#158448",
}: {
  size?: number;
  mood?: OlegMood;
  headband?: string;
}) {
  const blush = mood === "love" || mood === "laugh" || mood === "angry" ? 0.85 : mood === "sad" ? 0.25 : 0.55;
  return (
    <svg viewBox="0 0 120 172" width={size} height={(size * 172) / 120} aria-hidden="true">
      <path d="M47 128 C45 145 44 152 43 158" stroke="#6b3418" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M73 128 C75 145 76 152 77 158" stroke="#6b3418" strokeWidth="9" strokeLinecap="round" fill="none" />
      <ellipse cx="41" cy="161" rx="8" ry="6.5" fill="#6b3418" />
      <ellipse cx="79" cy="161" rx="8" ry="6.5" fill="#6b3418" />
      <path d="M60 14 C32 14 18 56 14 90 C10 124 32 144 60 144 C88 144 110 124 106 90 C102 56 88 14 60 14 Z" fill="#7e8a5c" />
      <g stroke="#6c774d" strokeWidth="1.4" opacity="0.7" fill="none">
        <path d="M20 70 C16 95 18 118 30 132" />
        <path d="M100 70 C104 95 102 118 90 132" />
        <path d="M25 55 C19 80 20 110 34 136" />
        <path d="M95 55 C101 80 100 110 86 136" />
      </g>
      <path d="M60 21 C38 21 26 58 23 90 C20 120 38 136 60 136 C82 136 100 120 97 90 C94 58 82 21 60 21 Z" fill="#e8ec7c" />
      {/* tennis headband */}
      <path d="M25 46 Q60 30 95 46 L98 58 Q60 42 22 58 Z" fill="#ffffff" stroke="#c9ced6" strokeWidth="1.2" />
      <path d="M24 51 Q60 35 96 51" stroke={headband} strokeWidth="2.2" fill="none" />
      <path d="M23.5 55 Q60 39 97 55" stroke="#d9f24a" strokeWidth="1.6" fill="none" />
      <path d="M96 50 L112 44 L108 53 Z" fill="#ffffff" stroke="#c9ced6" strokeWidth="1.2" />
      <path d="M97 54 L113 58 L106 62 Z" fill="#ffffff" stroke="#c9ced6" strokeWidth="1.2" />
      {/* cheeks */}
      <ellipse cx="38" cy="82" rx="5" ry="3" fill="#f4a3a3" opacity={blush} />
      <ellipse cx="82" cy="82" rx="5" ry="3" fill="#f4a3a3" opacity={blush} />
      <Face mood={mood} />
      {/* pit */}
      <circle cx="60" cy="112" r="18" fill="#6e2c12" />
      <path d="M49 106 Q53 99 60 98" stroke="#8c4325" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.8" />
    </svg>
  );
}

const ROTATING: OlegMood[] = ["happy", "wink", "laugh", "happy", "cool", "love"];

function norm(p: OlegPhrase, i: number): { text: string; mood: OlegMood } {
  return typeof p === "string" ? { text: p, mood: ROTATING[i % ROTATING.length] } : p;
}

/** Play one of Oleg's tricks (hop, spin, wiggle…) for a moment */
export function useTrick() {
  const [trick, setTrick] = useState<OlegTrick | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const play = useCallback((t?: OlegTrick) => {
    if (timer.current) clearTimeout(timer.current);
    setTrick(null);
    // next frame, so the same trick can play twice in a row
    requestAnimationFrame(() => setTrick(t ?? pick([...OLEG_TRICKS])));
    timer.current = setTimeout(() => setTrick(null), 900);
  }, []);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  return [trick, play] as const;
}

/**
 * Oleg with a speech bubble. Tap Oleg (or the bubble) to hear the next phrase —
 * he also does a random trick. Phrases change by themselves every ~9 seconds.
 */
export function Oleg({ phrases, size = 64, className = "" }: { phrases: OlegPhrase[]; size?: number; className?: string }) {
  const [i, setI] = useState(0);
  const [trick, play] = useTrick();
  const settings = useOlegSettings();
  const n = phrases.length;

  useEffect(() => {
    setI(Math.floor(Math.random() * n));
  }, [n]);

  const randomNext = useCallback(() => {
    setI((x) => (n < 2 ? 0 : (x + 1 + Math.floor(Math.random() * (n - 1))) % n));
  }, [n]);

  useEffect(() => {
    if (n < 2) return;
    const t = setInterval(() => {
      randomNext();
      if (Math.random() < 0.35) play(pick(["oleg-hop", "oleg-wiggle", "oleg-squash"] as OlegTrick[]));
    }, 9000);
    return () => clearInterval(t);
  }, [n, randomNext, play]);

  function next() {
    randomNext();
    play();
  }

  if (n === 0) return null;
  const p = norm(phrases[i % n], i);

  return (
    <button type="button" onClick={next} className={`flex w-full items-end gap-2 text-left ${className}`} aria-label="Oleg says">
      <span className="oleg-enter shrink-0">
        <span className={trick ?? "oleg-idle"}>
          <OlegSvg size={size} mood={p.mood} headband={settings.headband} />
        </span>
      </span>
      <span
        key={i}
        className="oleg-bubble relative mb-6 rounded-2xl rounded-bl-sm border border-court-200 bg-white px-3 py-2 text-sm leading-snug text-gray-800 shadow-sm"
      >
        {p.text}
      </span>
    </button>
  );
}

export { OLEG_MOODS };
