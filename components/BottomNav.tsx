"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBottomOverlay } from "@/lib/overlay";
import { useUnread } from "./Unread";

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d={d} />
    </svg>
  );
}

const items = [
  { href: "/", label: "Places", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" },
  { href: "/profile", label: "Profile", icon: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z" },
];

export function BottomNav() {
  const path = usePathname();
  const { total } = useUnread();
  const overlay = useBottomOverlay();
  return (
    <nav
      data-tm
      style={{ paddingBottom: overlay ? overlay : undefined }}
      className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)]"
    >
      <div className="mx-auto grid h-16 max-w-xl grid-cols-2">
        {items.map((it) => {
          const active = it.href === "/" ? path === "/" || path.startsWith("/place/") : path === it.href;
          return (
            <Link
              key={it.href}
              href={it.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-xs font-medium ${active ? "text-court-700" : "text-gray-500"}`}
            >
              <Icon d={it.icon} />
              {it.label}
              {it.href === "/" && total > 0 && (
                <span className="absolute top-2.5 left-1/2 ml-2 h-2.5 w-2.5 rounded-full bg-court-600 ring-2 ring-white" aria-label="New messages" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
