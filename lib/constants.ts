import type { PostCategory } from "./types";

export const TOURNAMENT_CATEGORIES = [
  "M15",
  "M25",
  "W15",
  "W35",
  "W50",
  "W75",
  "W100",
  "Other",
];

export const POST_CATEGORIES: { value: PostCategory; label: string; emoji: string; hint: string; color: string }[] = [
  { value: "roommate", label: "Roommate", emoji: "🛏️", hint: "Looking for someone to share a room / apartment", color: "bg-sky-100 text-sky-800" },
  { value: "transfer", label: "Transfer", emoji: "🚕", hint: "Share a taxi from the airport / station", color: "bg-amber-100 text-amber-800" },
  { value: "practice", label: "Practice", emoji: "🎾", hint: "Looking for a hitting partner", color: "bg-lime-100 text-lime-800" },
  { value: "stringing", label: "Stringing", emoji: "🧵", hint: "Need a stringer or offering stringing", color: "bg-violet-100 text-violet-800" },
  { value: "bring_sell", label: "Bring/Sell", emoji: "🛍️", hint: "Bring me strings / grips, or selling gear", color: "bg-rose-100 text-rose-800" },
];

export function categoryInfo(value: PostCategory) {
  return POST_CATEGORIES.find((c) => c.value === value) ?? POST_CATEGORIES[0];
}
