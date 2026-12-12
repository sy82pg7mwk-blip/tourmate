import Link from "next/link";

export const LEGAL_UPDATED = "12 December 2026";

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <article className="legal space-y-4 pb-8 text-[15px] leading-relaxed text-gray-800">
      <Link href="/" className="text-sm text-court-700">
        ← Back
      </Link>
      <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
      <p className="text-sm text-gray-500">Last updated: {LEGAL_UPDATED}</p>
      {children}
    </article>
  );
}

export function LegalLinks({ className = "" }: { className?: string }) {
  return (
    <p className={`text-center text-xs text-gray-500 ${className}`}>
      <Link href="/terms" className="underline">
        Terms
      </Link>{" "}
      ·{" "}
      <Link href="/privacy" className="underline">
        Privacy
      </Link>
    </p>
  );
}
