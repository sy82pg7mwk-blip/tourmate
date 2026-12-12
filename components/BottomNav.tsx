"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Badge, useUnread } from "./Unread";

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d={d} />
    </svg>
  );
}

const items = [
  { href: "/", label: "Places", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" },
  { href: "/chats", label: "Chats", icon: "M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z" },
  { href: "/profile", label: "Profile", icon: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z" },
];

export function BottomNav() {
  const path = usePathname();
  const { dmTotal, placesTotal } = useUnread();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid h-16 max-w-xl grid-cols-3">
        {items.map((it) => {
          const active =
            it.href === "/" ? path === "/" || path.startsWith("/place/") : it.href === "/chats" ? path.startsWith("/chats") : path === it.href;
          return (
            <Link
              key={it.href}
              href={it.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-xs font-medium ${active ? "text-court-700" : "text-gray-500"}`}
            >
              <Icon d={it.icon} />
              {it.label}
              {it.href === "/chats" && <Badge n={dmTotal} className="absolute top-1.5 left-1/2 ml-1.5" />}
              {it.href === "/" && placesTotal > 0 && (
                <span className="absolute top-2.5 left-1/2 ml-2 h-2.5 w-2.5 rounded-full bg-court-600 ring-2 ring-white" aria-label="New messages" />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
