"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { REACTIONS, previewText, toast, type ChatMessage } from "@/lib/chat";
import { olegSay } from "@/lib/oleg";
import { Sheet, SheetButton } from "./Sheet";
import { errorText } from "./ui";

const REASONS = ["Spam", "Scam / fraud", "Offensive", "Fake profile", "Other"];

/** Menu that opens when you tap a message: reactions, Reply, Copy, Edit, Delete, Report… */
export function MessageSheet({
  message,
  mine,
  isAdmin,
  myReaction,
  canMessagePrivately,
  onClose,
  onReact,
  onReply,
  onEdit,
  onDelete,
  onPlayer,
  onMessagePrivately,
}: {
  message: ChatMessage;
  mine: boolean;
  isAdmin: boolean;
  myReaction?: string;
  canMessagePrivately: boolean;
  onClose: () => void;
  onReact: (emoji: string) => void;
  onReply: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onPlayer: () => void;
  onMessagePrivately: () => void;
}) {
  const [reporting, setReporting] = useState(false);
  const isSticker = /^:oleg:[a-z]+:$/.test(message.body);
  const saved = !message.status;

  async function report(reason: string) {
    const { error } = await supabase().from("reports").insert({ message_id: message.id, reason });
    if (error && error.code !== "23505") return alert(errorText(error));
    onClose();
    olegSay("focus", "Thanks! An admin will check it 🕵️");
  }

  return (
    <Sheet onClose={onClose}>
      {saved && (
        <div className="mb-3 flex justify-between rounded-full bg-gray-100 p-1.5">
          {REACTIONS.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => onReact(e)}
              className={`flex h-10 w-10 items-center justify-center rounded-full text-2xl transition active:scale-125 ${
                myReaction === e ? "bg-court-200" : ""
              }`}
              aria-label={`React ${e}`}
            >
              {e}
            </button>
          ))}
        </div>
      )}

      <div className="mb-2 line-clamp-2 rounded-xl bg-gray-50 px-3 py-2 text-sm text-gray-600">
        <b className="text-gray-800">{mine ? "You" : message.author?.name ?? "Player"}:</b> {previewText(message)}
      </div>

      {reporting ? (
        <div className="space-y-2 py-2">
          <p className="text-sm font-semibold">Why are you reporting this message?</p>
          <div className="flex flex-wrap gap-2">
            {REASONS.map((r) => (
              <button key={r} type="button" onClick={() => report(r)} className="chip bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-red-200">
                {r}
              </button>
            ))}
          </div>
          <button type="button" className="text-sm text-gray-500" onClick={() => setReporting(false)}>
            Cancel
          </button>
        </div>
      ) : (
        <div className="divide-y divide-gray-100">
          {saved && (
            <SheetButton icon="↩️" onClick={onReply}>
              Reply
            </SheetButton>
          )}
          {!isSticker && message.body.trim() && (
            <SheetButton
              icon="📋"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(message.body);
                  toast("Copied");
                } catch {
                  toast("Could not copy");
                }
                onClose();
              }}
            >
              Copy text
            </SheetButton>
          )}
          {mine && saved && !isSticker && (
            <SheetButton icon="✏️" onClick={onEdit}>
              Edit
            </SheetButton>
          )}
          {!mine && (
            <SheetButton icon="👤" onClick={onPlayer}>
              {message.author?.name ?? "Player"}&apos;s profile & contacts
            </SheetButton>
          )}
          {!mine && canMessagePrivately && (
            <SheetButton icon="💬" onClick={onMessagePrivately}>
              Message privately
            </SheetButton>
          )}
          {!mine && saved && (
            <SheetButton icon="🚩" onClick={() => setReporting(true)}>
              Report
            </SheetButton>
          )}
          {(mine || isAdmin) && (
            <SheetButton icon="🗑️" danger onClick={onDelete}>
              {mine ? "Delete" : "Delete (admin)"}
            </SheetButton>
          )}
        </div>
      )}
    </Sheet>
  );
}
