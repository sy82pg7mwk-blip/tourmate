"use client";

import { useState } from "react";
import { OLEG_MOODS, olegSay, saveOleg, type OlegSettings } from "@/lib/oleg";
import { OlegSvg, useOlegSettings, useTrick } from "./Oleg";

const HEADBANDS = [
  { color: "#158448", name: "Court green" },
  { color: "#1d4ed8", name: "Hard court blue" },
  { color: "#c2410c", name: "Clay orange" },
  { color: "#7c3aed", name: "Purple" },
  { color: "#e11d48", name: "Red" },
  { color: "#111827", name: "Black" },
];

/** Oleg's corner in Profile: his faces, headband colour and on/off switches. More outfits later! */
export function OlegSettingsCard() {
  const s = useOlegSettings();
  const [mood, setMood] = useState(0);
  const [trick, play] = useTrick();

  function update(patch: Partial<OlegSettings>) {
    saveOleg({ ...s, ...patch });
  }

  return (
    <section className="card space-y-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setMood((m) => (m + 1) % OLEG_MOODS.length);
            play();
          }}
          aria-label="Change Oleg's face"
        >
          <span className={trick ?? "oleg-idle"}>
            <OlegSvg size={60} mood={OLEG_MOODS[mood]} headband={s.headband} />
          </span>
        </button>
        <div>
          <h2 className="font-semibold">Oleg 🥑</h2>
          <p className="text-sm text-gray-500">Your tour buddy. Tap him to change his face.</p>
        </div>
      </div>

      <div>
        <div className="mb-2 text-sm font-medium text-gray-700">Headband</div>
        <div className="flex flex-wrap gap-2">
          {HEADBANDS.map((h) => (
            <button
              key={h.color}
              type="button"
              onClick={() => {
                update({ headband: h.color });
                olegSay("cool", `${h.name}? Stylish! 😎`);
              }}
              className={`h-9 w-9 rounded-full ring-offset-2 ${s.headband === h.color ? "ring-2 ring-court-600" : "ring-1 ring-gray-300"}`}
              style={{ background: h.color }}
              aria-label={h.name}
              title={h.name}
            />
          ))}
        </div>
        <p className="mt-2 text-xs text-gray-400">More outfits coming soon 👕🧢</p>
      </div>

      <label className="flex items-center justify-between gap-3 text-sm">
        <span>Peek out from the edges sometimes</span>
        <input type="checkbox" className="h-5 w-5 accent-court-600" checked={s.peek} onChange={(e) => update({ peek: e.target.checked })} />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        <span>React to what I do</span>
        <input type="checkbox" className="h-5 w-5 accent-court-600" checked={s.react} onChange={(e) => update({ react: e.target.checked })} />
      </label>
    </section>
  );
}
