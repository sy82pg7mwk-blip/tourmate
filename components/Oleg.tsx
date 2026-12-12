"use client";

import { useEffect, useState } from "react";

/**
 * Oleg — the TourMate mascot: a plush avocado with a tennis headband.
 * Drawn as SVG so it is sharp on every phone and weighs almost nothing.
 */
export function OlegSvg({ size = 64 }: { size?: number }) {
  return (
    <svg viewBox="0 0 120 172" width={size} height={(size * 172) / 120} aria-hidden="true">
      {/* keyring */}
      <circle cx="66" cy="9" r="7" fill="none" stroke="#b8bcc2" strokeWidth="2.5" />
      {/* legs */}
      <path d="M47 128 C45 145 44 152 43 158" stroke="#6b3418" strokeWidth="9" strokeLinecap="round" fill="none" />
      <path d="M73 128 C75 145 76 152 77 158" stroke="#6b3418" strokeWidth="9" strokeLinecap="round" fill="none" />
      <ellipse cx="41" cy="161" rx="8" ry="6.5" fill="#6b3418" />
      <ellipse cx="79" cy="161" rx="8" ry="6.5" fill="#6b3418" />
      {/* skin (ribbed corduroy) */}
      <path d="M60 14 C32 14 18 56 14 90 C10 124 32 144 60 144 C88 144 110 124 106 90 C102 56 88 14 60 14 Z" fill="#7e8a5c" />
      <g stroke="#6c774d" strokeWidth="1.4" opacity="0.7" fill="none">
        <path d="M20 70 C16 95 18 118 30 132" />
        <path d="M100 70 C104 95 102 118 90 132" />
        <path d="M25 55 C19 80 20 110 34 136" />
        <path d="M95 55 C101 80 100 110 86 136" />
      </g>
      {/* flesh */}
      <path d="M60 21 C38 21 26 58 23 90 C20 120 38 136 60 136 C82 136 100 120 97 90 C94 58 82 21 60 21 Z" fill="#e8ec7c" />
      {/* tennis headband */}
      <path d="M25 46 Q60 30 95 46 L98 58 Q60 42 22 58 Z" fill="#ffffff" stroke="#c9ced6" strokeWidth="1.2" />
      <path d="M24 51 Q60 35 96 51" stroke="#158448" strokeWidth="2.2" fill="none" />
      <path d="M23.5 55 Q60 39 97 55" stroke="#d9f24a" strokeWidth="1.6" fill="none" />
      {/* headband tails */}
      <path d="M96 50 L112 44 L108 53 Z" fill="#ffffff" stroke="#c9ced6" strokeWidth="1.2" />
      <path d="M97 54 L113 58 L106 62 Z" fill="#ffffff" stroke="#c9ced6" strokeWidth="1.2" />
      {/* face */}
      <circle cx="47" cy="70" r="4.6" fill="#1f1f1f" />
      <circle cx="73" cy="70" r="4.6" fill="#1f1f1f" />
      <circle cx="48.4" cy="68.6" r="1.3" fill="#ffffff" />
      <circle cx="74.4" cy="68.6" r="1.3" fill="#ffffff" />
      <path d="M48 82 Q60 93 72 82" stroke="#1f1f1f" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <ellipse cx="38" cy="82" rx="5" ry="3" fill="#f4a3a3" opacity="0.55" />
      <ellipse cx="82" cy="82" rx="5" ry="3" fill="#f4a3a3" opacity="0.55" />
      {/* pit */}
      <circle cx="60" cy="112" r="18" fill="#6e2c12" />
      <path d="M49 106 Q53 99 60 98" stroke="#8c4325" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.8" />
    </svg>
  );
}

/**
 * Oleg with a speech bubble. Tap Oleg (or the bubble) to hear the next phrase.
 * Phrases also change by themselves every ~9 seconds.
 */
export function Oleg({ phrases, size = 64, className = "" }: { phrases: string[]; size?: number; className?: string }) {
  const [i, setI] = useState(0);
  const [hop, setHop] = useState(false);

  // start from a random phrase, so Oleg doesn't always say the same thing
  useEffect(() => {
    setI(Math.floor(Math.random() * phrases.length));
  }, [phrases.length]);

  useEffect(() => {
    if (phrases.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % phrases.length), 9000);
    return () => clearInterval(t);
  }, [phrases.length]);

  function next() {
    setI((x) => (x + 1) % phrases.length);
    setHop(true);
    setTimeout(() => setHop(false), 450);
  }

  if (phrases.length === 0) return null;

  return (
    <button type="button" onClick={next} className={`flex w-full items-end gap-2 text-left ${className}`} aria-label="Oleg says">
      <span className={`shrink-0 ${hop ? "oleg-hop" : "oleg-idle"}`}>
        <OlegSvg size={size} />
      </span>
      <span
        key={i}
        className="oleg-bubble relative mb-6 rounded-2xl rounded-bl-sm border border-court-200 bg-white px-3 py-2 text-sm leading-snug text-gray-800 shadow-sm"
      >
        {phrases[i % phrases.length]}
      </span>
    </button>
  );
}
