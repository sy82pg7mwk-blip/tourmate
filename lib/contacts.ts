import type { Profile } from "./types";

export type ContactLink = { kind: "whatsapp" | "telegram" | "instagram"; label: string; href: string };

function clean(v: string | null | undefined) {
  return (v ?? "").trim();
}

/** "+33 6 12-34" -> "33612 34" digits only, for wa.me */
export function waDigits(v: string) {
  return v.replace(/[^\d]/g, "");
}

/** "@john", "t.me/john", "https://t.me/john" -> "john" */
export function handle(v: string) {
  return v
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^(www\.)?(t\.me|telegram\.me|instagram\.com)\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "");
}

export function contactLinks(p: Pick<Profile, "whatsapp" | "telegram" | "instagram">, message?: string): ContactLink[] {
  const out: ContactLink[] = [];
  const wa = waDigits(clean(p.whatsapp));
  if (wa) {
    const text = message ? `?text=${encodeURIComponent(message)}` : "";
    out.push({ kind: "whatsapp", label: "WhatsApp", href: `https://wa.me/${wa}${text}` });
  }
  const tg = handle(clean(p.telegram));
  if (tg) out.push({ kind: "telegram", label: "Telegram", href: `https://t.me/${tg}` });
  const ig = handle(clean(p.instagram));
  if (ig) out.push({ kind: "instagram", label: "Instagram", href: `https://instagram.com/${ig}` });
  return out;
}
