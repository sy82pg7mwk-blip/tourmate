import { supabase } from "./supabase";
import { compressPhoto } from "./image";
import type { Author, Message } from "./types";

/** A chat room: the chat of a place, or a private chat between two players */
export type Room = { kind: "section" | "dm"; id: string };

export type ChatMessage = Message & {
  author?: Author | null;
  /** only for my messages that are not saved yet */
  status?: "sending" | "failed";
  /** local preview of a photo that is still uploading */
  localImage?: string;
};

export const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥", "🙏", "🎾"] as const;

export const roomColumn = (room: Room) => (room.kind === "section" ? "section_id" : "thread_id");

/** "Today", "Yesterday", "Mon, 3 Dec", "3 Dec 2025" */
export function dayLabel(ts: string) {
  const d = new Date(ts);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  const sameYear = d.getFullYear() === today.getFullYear();
  return d.toLocaleDateString("en-GB", sameYear ? { weekday: "short", day: "numeric", month: "short" } : { day: "numeric", month: "short", year: "numeric" });
}

export const hhmm = (ts: string) => new Date(ts).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** "14:05" today, "Yesterday", "Mon", or "3 Dec" — for the chats list */
export function shortWhen(ts: string) {
  const d = new Date(ts);
  const days = (Date.now() - d.getTime()) / 86_400_000;
  if (d.toDateString() === new Date().toDateString()) return hhmm(ts);
  if (days < 2) return "Yesterday";
  if (days < 7) return d.toLocaleDateString("en-GB", { weekday: "short" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

const NAME_COLORS = ["text-sky-700", "text-amber-700", "text-violet-700", "text-rose-700", "text-teal-700", "text-indigo-700", "text-orange-700", "text-emerald-700"];
/** A stable colour for a player's name in group chats (like Telegram) */
export function nameColor(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return NAME_COLORS[h % NAME_COLORS.length];
}

/** Uploads a chat photo into chat/<my id>/<random>.jpg and returns its public address */
export async function uploadChatPhoto(userId: string, file: File) {
  const blob = await compressPhoto(file);
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const storage = supabase().storage.from("chat");
  const { error } = await storage.upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw error;
  return storage.getPublicUrl(path).data.publicUrl;
}

/** Removes my photo file when its message is deleted */
export async function removeChatPhoto(url: string | null) {
  const marker = "/object/public/chat/";
  if (!url || !url.includes(marker)) return;
  await supabase().storage.from("chat").remove([decodeURIComponent(url.split(marker)[1])]);
}

/** Remembers that I have read this room up to now (for the unread badges) */
export async function markRead(roomId: string) {
  await supabase()
    .from("chat_reads")
    .upsert({ room_id: roomId, last_read_at: new Date().toISOString() }, { onConflict: "user_id,room_id" });
  window.dispatchEvent(new Event("chat:read"));
}

/** Opens (or creates) the private chat with a player; returns the chat id */
export async function openDm(otherId: string): Promise<string> {
  const { data, error } = await supabase().rpc("open_dm", { p_other: otherId });
  if (error) {
    if (/open_dm|schema cache|does not exist/i.test(error.message))
      throw new Error("Private chats are not switched on yet (the admin needs to run update-chat.sql in Supabase).");
    throw error;
  }
  return data as string;
}

/** Short text of a message for previews: "📷 Photo", "🥑 Sticker", or the text */
export function previewText(m: Pick<Message, "body" | "image_url">) {
  if (/^:oleg:[a-z]+:$/.test(m.body)) return "🥑 Sticker";
  if (m.image_url) return m.body.trim() ? `📷 ${m.body}` : "📷 Photo";
  return m.body;
}

/** Tiny event bus for toasts ("Copied", "New message from …") */
export type ToastMsg = { text: string; href?: string; avatar?: { name: string; url: string | null } };
export function toast(t: ToastMsg | string) {
  window.dispatchEvent(new CustomEvent<ToastMsg>("toast:show", { detail: typeof t === "string" ? { text: t } : t }));
}
