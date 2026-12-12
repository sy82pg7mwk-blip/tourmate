"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ToastMsg } from "@/lib/chat";
import { Avatar } from "./Avatar";

/** Small pop-up at the top of the screen ("Copied", "Marco: hi!") */
export function Toaster() {
  const [t, setT] = useState<(ToastMsg & { key: number }) | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const on = (e: Event) => {
      const detail = (e as CustomEvent<ToastMsg>).detail;
      setT({ ...detail, key: Date.now() });
      clearTimeout(timer);
      timer = setTimeout(() => setT(null), detail.href ? 5000 : 1800);
    };
    window.addEventListener("toast:show", on);
    return () => {
      window.removeEventListener("toast:show", on);
      clearTimeout(timer);
    };
  }, []);

  if (!t) return null;
  const inner = (
    <div className="flex items-center gap-3 rounded-2xl bg-gray-900/95 px-4 py-3 text-sm text-white shadow-xl">
      {t.avatar && <Avatar name={t.avatar.name} url={t.avatar.url} size={32} />}
      <span className="line-clamp-2 min-w-0 flex-1 break-words">{t.text}</span>
    </div>
  );
  return (
    <div key={t.key} className="toast-in fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-50 mx-auto max-w-md px-4">
      {t.href ? (
        <Link href={t.href} onClick={() => setT(null)}>
          {inner}
        </Link>
      ) : (
        inner
      )}
    </div>
  );
}
