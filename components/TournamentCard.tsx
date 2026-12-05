import Link from "next/link";
import { fmtRange } from "@/lib/format";
import type { Tournament } from "@/lib/types";

export function CategoryBadge({ category }: { category: string }) {
  const women = category.toUpperCase().startsWith("W");
  return (
    <span className={`chip ${women ? "bg-pink-100 text-pink-800" : "bg-court-100 text-court-800"}`}>{category}</span>
  );
}

export function TournamentCard({ t, going, goingCount }: { t: Tournament; going?: boolean; goingCount?: number }) {
  return (
    <Link href={`/tournaments/${t.id}`} className="card block transition hover:border-court-300 active:bg-gray-50">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryBadge category={t.category} />
            {going && <span className="chip bg-ball text-court-900">I&apos;m going</span>}
          </div>
          <h3 className="mt-1.5 truncate font-semibold">{t.name}</h3>
          <p className="text-sm text-gray-600">
            {t.city}, {t.country}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-sm font-medium text-gray-800">{fmtRange(t.start_date, t.end_date)}</div>
          {typeof goingCount === "number" && (
            <div className="mt-1 text-xs text-gray-500">
              {goingCount} {goingCount === 1 ? "player" : "players"} going
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}
