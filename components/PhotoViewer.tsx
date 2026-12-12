"use client";

import { useEffect } from "react";

/** Full-screen photo. Tap anywhere to close. */
export function PhotoViewer({ url, onClose }: { url: string; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black" onClick={onClose}>
      <img src={url} alt="" className="max-h-full max-w-full object-contain" />
      <button className="absolute top-[calc(1rem+env(safe-area-inset-top))] right-4 rounded-full bg-white/15 px-3 py-1 text-2xl text-white" aria-label="Close">
        ×
      </button>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-[calc(1.5rem+env(safe-area-inset-bottom))] rounded-full bg-white/15 px-4 py-2 text-sm text-white"
      >
        Open original
      </a>
    </div>
  );
}
