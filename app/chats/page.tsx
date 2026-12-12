"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { previewText, shortWhen } from "@/lib/chat";
import { useAuth } from "@/components/AuthProvider";
import { Avatar } from "@/components/Avatar";
import { Oleg } from "@/components/Oleg";
import { Badge, useUnread } from "@/components/Unread";
import { ErrorBox, Spinner, errorText } from "@/components/ui";

type Row = {
  thread_id: string;
  last_message_at: string;
  other_id: string;
  other_name: string;
  other_country: string;
  other_avatar: string | null;
  last_body: string;
  last_image: string | null;
  last_user: string;
  unread: number;
};

/** List of my private chats, newest first (like the main screen of WhatsApp) */
export default function ChatsPage() {
  const { userId } = useAuth();
  const { version } = useUnread();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const load = () =>
      supabase()
        .rpc("my_chats")
        .then(({ data, error }) => {
          if (error) {
            const msg = errorText(error);
            setError(/my_chats|schema cache|does not exist/i.test(msg) ? "Private chats are not switched on yet — the admin needs to run update-chat.sql in Supabase." : msg);
          } else setError(null);
          setRows((data as Row[]) ?? []);
        });
    load();
    const onRead = () => load();
    window.addEventListener("chat:read", onRead);
    return () => window.removeEventListener("chat:read", onRead);
  }, [version]);

  if (rows === null) return <Spinner />;
  const q = query.trim().toLowerCase();
  const list = q ? rows.filter((r) => r.other_name.toLowerCase().includes(q)) : rows;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Chats</h1>
      {error && <ErrorBox>{error}</ErrorBox>}

      {rows.length > 5 && <input className="input" type="search" placeholder="Search by name…" value={query} onChange={(e) => setQuery(e.target.value)} />}

      {rows.length === 0 && !error ? (
        <div className="space-y-4">
          <Oleg phrases={["No private chats yet 💬", "Tap a player in a place chat or on a post → Message", "Find a roommate, then chat in private 🤫"]} size={72} />
          <div className="card text-sm text-gray-600">
            To start a private chat, open a place → tap a player&apos;s message or avatar → <b>Message privately</b>. Or press <b>💬 Message</b> on a post.
          </div>
        </div>
      ) : (
        <ul className="card divide-y divide-gray-100 p-0">
          {list.map((r) => {
            const mine = r.last_user === userId;
            return (
              <li key={r.thread_id}>
                <Link href={`/chats/${r.thread_id}`} className="flex items-center gap-3 px-4 py-3 active:bg-gray-50">
                  <Avatar name={r.other_name} url={r.other_avatar} size={52} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="truncate font-semibold">{r.other_name}</span>
                      <span className={`ml-auto shrink-0 text-xs ${r.unread ? "font-semibold text-court-700" : "text-gray-400"}`}>{shortWhen(r.last_message_at)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`truncate text-sm ${r.unread ? "font-medium text-gray-900" : "text-gray-500"}`}>
                        {mine && <span className="text-court-600">✓ </span>}
                        {previewText({ body: r.last_body, image_url: r.last_image })}
                      </span>
                      <Badge n={r.unread} className="ml-auto shrink-0" />
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
