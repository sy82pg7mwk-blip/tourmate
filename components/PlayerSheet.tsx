"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { openDm } from "@/lib/chat";
import type { Author } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { ContactButtons } from "./ContactButtons";
import { Sheet } from "./Sheet";
import { errorText } from "./ui";

/** "Message" button: opens (or creates) a private chat with this player */
export function MessageButton({ playerId, className = "btn-primary" }: { playerId: string; className?: string }) {
  const router = useRouter();
  const { userId } = useAuth();
  const [busy, setBusy] = useState(false);
  if (playerId === userId) return null;
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          router.push(`/chats/${await openDm(playerId)}`);
        } catch (e) {
          alert(errorText(e));
          setBusy(false);
        }
      }}
    >
      💬 {busy ? "Opening…" : "Message"}
    </button>
  );
}

/** Card with a player's photo, name and contacts */
export function PlayerSheet({ player, onClose, showMessage = true }: { player: Author; onClose: () => void; showMessage?: boolean }) {
  const { userId } = useAuth();
  const mine = player.id === userId;
  return (
    <Sheet onClose={onClose}>
      <div className="flex flex-col items-center gap-2 pb-2 text-center">
        <Avatar name={player.name} url={player.avatar_url} size={96} />
        <div className="text-xl font-bold">
          {player.name} {mine && <span className="font-normal text-court-700">(you)</span>}
        </div>
        <div className="text-sm text-gray-500">
          {player.country} · {player.tour === "women" ? "Women's tour" : "Men's tour"}
        </div>
      </div>
      <div className="space-y-3 pt-2">
        {showMessage && !mine && <MessageButton playerId={player.id} className="btn-primary w-full" />}
        <div className="flex justify-center">
          <ContactButtons person={player} />
        </div>
      </div>
    </Sheet>
  );
}
