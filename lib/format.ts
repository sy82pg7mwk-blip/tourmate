/** Dates are stored as "YYYY-MM-DD". We format them in UTC so they never shift by a day. */
function toDate(d: string) {
  return new Date(`${d}T00:00:00Z`);
}

export function fmtDay(d: string) {
  return toDate(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}




export function timeAgo(ts: string) {
  const sec = Math.max(0, Math.floor((Date.now() - new Date(ts).getTime()) / 1000));
  if (sec < 60) return "just now";
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.floor(h / 24);
  if (days < 30) return `${days} d ago`;
  return new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}


/** Time of a chat message: "14:05", or "3 Dec 14:05" if not today */
export function fmtTime(ts: string) {
  const d = new Date(ts);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  if (d.toDateString() === new Date().toDateString()) return time;
  return `${d.toLocaleDateString("en-GB", { day: "numeric", month: "short" })} ${time}`;
}
