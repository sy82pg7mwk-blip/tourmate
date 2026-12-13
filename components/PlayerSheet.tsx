"use client";

import type { Author } from "@/lib/types";
import { useAuth } from "./AuthProvider";
import { Avatar } from "./Avatar";
import { ContactButtons } from "./ContactButtons";
import { Sheet } from "./Sheet";

/** Card with a player's photo, name and contacts (to write privately on WhatsApp / Telegram / Instagram) */
export function PlayerSheet({ player, onClose, message }: { player: Author; onClose: () => void; message?: string }) {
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
      {!mine && (
        <div className="space-y-2 pt-3 text-center">
          <p className="text-sm text-gray-500">Write privately:</p>
          <div className="flex justify-center">
            <ContactButtons person={player} message={message} />
          </div>
        </div>
      )}
    </Sheet>
  );
}
