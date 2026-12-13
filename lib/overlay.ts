"use client";

import { useEffect, useState } from "react";

/**
 * Some hosts draw their own badge over the bottom of the page
 * (e.g. "Powered by Netlify" in the bottom-right corner). It is not part of
 * our app, so we cannot move it — instead we measure how much of the bottom
 * of the screen it covers and lift our bottom bars above it.
 * Everything of our app is inside <div data-tm> (see app/layout.tsx).
 */
export function useBottomOverlay() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      let top = h;
      for (const y of [4, 16, 28, 40, 54, 70])
        for (const x of [w - 16, w - 50, w - 90, w - 140, w / 2, 40]) {
          const el = document.elementFromPoint(x, h - y);
          if (!el || el === document.body || el === document.documentElement) continue;
          if (el.tagName !== "IFRAME" && el.closest("[data-tm]")) continue; // ours
          const r = el.getBoundingClientRect();
          if (r.height > 0 && r.height < 160 && r.top < top) top = r.top;
        }
      const next = Math.round(Math.max(0, h - top));
      setInset((prev) => (Math.abs(prev - next) > 1 ? next : prev));
    };
    check();
    const id = setInterval(check, 2000);
    window.addEventListener("resize", check);
    return () => {
      clearInterval(id);
      window.removeEventListener("resize", check);
    };
  }, []);
  return inset;
}
