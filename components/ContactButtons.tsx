"use client";

import { contactLinks } from "@/lib/contacts";
import type { Profile } from "@/lib/types";

const styles: Record<string, string> = {
  whatsapp: "bg-[#25D366] text-white",
  telegram: "bg-[#229ED9] text-white",
  instagram: "bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white",
};

export function ContactButtons({
  person,
  message,
  size = "md",
}: {
  person: Pick<Profile, "whatsapp" | "telegram" | "instagram">;
  message?: string;
  size?: "sm" | "md";
}) {
  const links = contactLinks(person, message);
  if (links.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {links.map((l) => (
        <a
          key={l.kind}
          href={l.href}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex items-center rounded-full font-semibold ${styles[l.kind]} ${
            size === "sm" ? "px-3 py-1 text-xs" : "px-3.5 py-1.5 text-sm"
          }`}
        >
          {l.label}
        </a>
      ))}
    </div>
  );
}
