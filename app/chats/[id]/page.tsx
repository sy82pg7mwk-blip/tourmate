"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { AUTHOR_COLS, type Author } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { Avatar } from "@/components/Avatar";
import { Chat, type ChatStatus } from "@/components/Chat";
import { PlayerSheet } from "@/components/PlayerSheet";
import { Empty, Spinner } from "@/components/ui";

/** A private chat with one player */
export default function ConversationPage() {
  const { id } = useParams<{ id: string }>();
  const { userId } = useAuth();
  const [other, setOther] = useState<Author | null | undefined>(undefined);
  const [status, setStatus] = useState<ChatStatus>({ online: [], typing: [] });
  const [showPlayer, setShowPlayer] = useState(false);

  useEffect(() => {
    (async () => {
      const sb = supabase();
      const { data: t } = await sb.from("dm_threads").select("user1,user2").eq("id", id).maybeSingle();
      if (!t) return setOther(null);
      const thread = t as { user1: string; user2: string };
      const otherId = thread.user1 === userId ? thread.user2 : thread.user1;
      const { data } = await sb.from("profiles").select(AUTHOR_COLS).eq("id", otherId).maybeSingle();
      setOther((data as Author) ?? null);
    })();
  }, [id, userId]);

  const onStatus = useCallback((s: ChatStatus) => setStatus(s), []);

  if (other === undefined) return <Spinner />;
  if (other === null)
    return (
      <div className="space-y-3">
        <Empty>This chat was not found.</Empty>
        <Link href="/chats" className="btn-secondary w-full">
          ← Chats
        </Link>
      </div>
    );

  const isOnline = status.online.includes(other.id);
  const line = status.typing.length ? "typing…" : isOnline ? "online" : other.country;

  return (
    <div>
      <div className="sticky top-[calc(3.5rem+1px+env(safe-area-inset-top))] z-20 -mx-4 -mt-4 flex items-center gap-3 border-b border-gray-200 bg-white/95 px-3 py-2 backdrop-blur">
        <Link href="/chats" className="px-1 text-3xl leading-none text-court-700" aria-label="Back to chats">
          ‹
        </Link>
        <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setShowPlayer(true)}>
          <span className="relative">
            <Avatar name={other.name} url={other.avatar_url} size={40} />
            {isOnline && <span className="absolute right-0 bottom-0 h-3 w-3 rounded-full bg-green-500 ring-2 ring-white" />}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{other.name}</span>
            <span className={`block truncate text-xs ${status.typing.length || isOnline ? "text-court-600" : "text-gray-500"}`}>{line}</span>
          </span>
        </button>
      </div>
      <div className="pt-4">
        <Chat room={{ kind: "dm", id }} aboveNav={false} onStatus={onStatus} />
      </div>
      {showPlayer && <PlayerSheet player={other} onClose={() => setShowPlayer(false)} showMessage={false} />}
    </div>
  );
}
