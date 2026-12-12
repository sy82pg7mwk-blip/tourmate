/**
 * Everything about Oleg, the TourMate mascot 🥑
 * - his moods (faces)
 * - what he says on each screen (add your own lines!)
 * - reactions: any part of the app can call olegSay(...) and Oleg peeks out
 * - chat stickers
 * - his settings (stored on this phone; later: outfits / customisation)
 */

export const OLEG_MOODS = ["happy", "wink", "laugh", "surprised", "sad", "love", "cool", "sleepy", "focus"] as const;
export type OlegMood = (typeof OLEG_MOODS)[number];

/** A phrase is a text, or a text with a face */
export type OlegPhrase = string | { text: string; mood: OlegMood };

/* ---------- phrases on screens ---------- */

export function homePhrases(name?: string): OlegPhrase[] {
  const first = name ? name.split(" ")[0] : "";
  return [
    { text: first ? `Hi ${first}! Where are you playing this week? 🎾` : "Hi! I'm Oleg 🥑 Where are you playing this week?", mood: "happy" },
    { text: "Looking for a hitting partner? Pick a place!", mood: "wink" },
    { text: "Sharing a taxi = more money for strings 😉", mood: "cool" },
    { text: "M15 today, Grand Slam tomorrow!", mood: "focus" },
    { text: "Did you pack enough overgrips? Me neither.", mood: "surprised" },
    { text: "I've been on tour since kindergarten 🥑", mood: "love" },
    { text: "Tap a place — someone there needs a roommate!", mood: "laugh" },
  ];
}

export const boardPhrases: OlegPhrase[] = [
  { text: "Need a roommate? Post it here!", mood: "happy" },
  { text: "Looking for a partner? Tap “+ New post” 🎾", mood: "wink" },
  { text: "Who's stringing tonight? 🧵", mood: "surprised" },
  { text: "Ask someone to bring strings from home!", mood: "cool" },
  { text: "Landing at the airport? Share a taxi! 🚕", mood: "laugh" },
  { text: "Close your post when you found someone 👍", mood: "happy" },
];

export const chatPhrases: OlegPhrase[] = [
  { text: "Say hi to other players 👋", mood: "happy" },
  { text: "Ask who's arriving tomorrow!", mood: "wink" },
  { text: "Anyone up for practice at 9? 🎾", mood: "focus" },
  { text: "Lost your match? The chat is here for you 🥑", mood: "sad" },
  { text: "Try my stickers — tap 🥑 next to the message box!", mood: "love" },
];

export function profilePhrases(opts: { hasPhoto: boolean; saved: boolean }): OlegPhrase[] {
  const list: OlegPhrase[] = [];
  if (!opts.saved) list.push({ text: "Save your account so you don't lose me 🥺", mood: "sad" });
  list.push(opts.hasPhoto ? { text: "Nice photo! 😎", mood: "cool" } : { text: "Add a photo so players recognize you!", mood: "surprised" });
  list.push({ text: "Keep your WhatsApp up to date — partners will text you!", mood: "wink" });
  list.push({ text: "Good luck in the draw! 🍀", mood: "love" });
  return list;
}

/** Things Oleg says when he peeks out from the edge of the screen by himself */
export const peekPhrases: OlegPhrase[] = [
  { text: "Psst… anyone need a hitting partner? 👀", mood: "wink" },
  { text: "Just checking on you 🥑", mood: "happy" },
  { text: "Drink water between sets!", mood: "focus" },
  { text: "Is it practice time yet? 😴", mood: "sleepy" },
  { text: "Boo! Did I scare you?", mood: "laugh" },
  { text: "New posts might be waiting for you!", mood: "surprised" },
  { text: "You've got this. Next match is yours 💪", mood: "cool" },
];

/* ---------- reactions (Oleg peeks out and says something) ---------- */

export type OlegReaction = { text: string; mood: OlegMood };
const EVENT = "oleg:say";

/** Make Oleg pop out and react, e.g. olegSay("love", "Nice photo!") */
export function olegSay(mood: OlegMood, text: string) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<OlegReaction>(EVENT, { detail: { mood, text } }));
}

export function onOlegSay(fn: (r: OlegReaction) => void) {
  const h = (e: Event) => fn((e as CustomEvent<OlegReaction>).detail);
  window.addEventListener(EVENT, h);
  return () => window.removeEventListener(EVENT, h);
}

/** Pick a random line */
export function pick<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/* ---------- chat stickers ---------- */

/** A sticker is sent as a chat message with the text ":oleg:<mood>:" */
export function stickerCode(mood: OlegMood) {
  return `:oleg:${mood}:`;
}

export function parseSticker(body: string): OlegMood | null {
  const m = /^:oleg:([a-z]+):$/.exec(body.trim());
  return m && (OLEG_MOODS as readonly string[]).includes(m[1]) ? (m[1] as OlegMood) : null;
}

/* ---------- settings (on this phone) ---------- */

export type OlegSettings = {
  /** Oleg peeks out by himself from time to time */
  peek: boolean;
  /** Oleg reacts to what you do (new post, photo…) */
  react: boolean;
  /** headband stripe colour — first step of customisation */
  headband: string;
};

const KEY = "tourmate-oleg";
export const DEFAULT_OLEG: OlegSettings = { peek: true, react: true, headband: "#158448" };

export function loadOleg(): OlegSettings {
  if (typeof window === "undefined") return DEFAULT_OLEG;
  try {
    return { ...DEFAULT_OLEG, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULT_OLEG;
  }
}

export function saveOleg(s: OlegSettings) {
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new Event("oleg:settings"));
}
