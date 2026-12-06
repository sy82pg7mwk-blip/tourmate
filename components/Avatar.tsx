const COLORS = ["bg-court-600", "bg-sky-600", "bg-amber-600", "bg-violet-600", "bg-rose-600", "bg-teal-600", "bg-indigo-600"];

function colorFor(name: string) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

/** Round photo, or a coloured circle with the first letter of the name. */
export function Avatar({ name, url, size = 40 }: { name: string; url?: string | null; size?: number }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  if (url) {
    return <img src={url} alt={name} style={style} className="shrink-0 rounded-full bg-gray-200 object-cover" loading="lazy" />;
  }
  return (
    <div style={style} className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white ${colorFor(name || "?")}`}>
      {(name.trim()[0] ?? "?").toUpperCase()}
    </div>
  );
}
