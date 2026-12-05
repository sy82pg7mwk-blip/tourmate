"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d={d} />
    </svg>
  );
}

const items = [
  { href: "/", label: "Tournaments", icon: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" },
  { href: "/tournaments/new", label: "Add", icon: "M12 5v14M5 12h14" },
  { href: "/profile", label: "Profile", icon: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z" },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-gray-200 bg-white/95 backdrop-blur pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-xl grid-cols-3">
        {items.map((it) => {
          const active = it.href === "/" ? path === "/" || (path.startsWith("/tournaments/") && path !== "/tournaments/new") : path === it.href;
          return (
            <Link
              key={it.href}
              href={it.href}
              className={`flex flex-col items-center gap-0.5 py-2 text-xs font-medium ${active ? "text-court-700" : "text-gray-500"}`}
            >
              <Icon d={it.icon} />
              {it.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
