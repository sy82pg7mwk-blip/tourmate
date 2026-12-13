"use client";

import { useEffect } from "react";
import { useBottomOverlay } from "@/lib/overlay";

/** Panel that slides up from the bottom of the screen (like in WhatsApp / Telegram) */
export function Sheet({ onClose, children }: { onClose: () => void; children: React.ReactNode }) {
  const overlay = useBottomOverlay(); // keep the last button above a host badge (e.g. "Powered by Netlify")
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40" onClick={onClose}>
      <div
        className="sheet-up max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-2xl"
        style={overlay ? { paddingBottom: overlay + 16 } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-gray-300" />
        {children}
      </div>
    </div>
  );
}

export function SheetButton({
  icon,
  children,
  onClick,
  danger,
  disabled,
}: {
  icon: string;
  children: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-4 rounded-xl px-3 py-3 text-left text-[15px] font-medium active:bg-gray-100 disabled:opacity-50 ${
        danger ? "text-red-600" : "text-gray-900"
      }`}
    >
      <span className="w-6 text-center text-xl">{icon}</span>
      {children}
    </button>
  );
}
