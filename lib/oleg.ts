/**
 * Everything about Oleg, the TourMate mascot 🥑
 * - his moods (faces)
 * - what he says on each screen (add your own lines!)
 * - reactions: any part of the app can call olegSay(...) and Oleg peeks out
 * - chat stickers
 * - his settings (stored on this phone; later: outfits / customisation)
 */

export const OLEG_MOODS = ["happy", "wink", "laugh", "surprised", "sad", "love", "cool", "sleepy", "focus", "angry", "dizzy"] as const;
export type OlegMood = (typeof OLEG_MOODS)[number];

/** A phrase is a text, or a text with a face */
export type OlegPhrase = string | { text: string; mood: OlegMood };

/** How Oleg moves when you tap him */
export const OLEG_TRICKS = ["oleg-hop", "oleg-spin", "oleg-wiggle", "oleg-squash", "oleg-flip", "oleg-shake"] as const;
export type OlegTrick = (typeof OLEG_TRICKS)[number];

/* ---------- life on tour: jokes every player knows ---------- */

export const tourPhrases: OlegPhrase[] = [
  { text: "Prize money: covers the strings. Almost.", mood: "sad" },
  { text: "No Hawk-Eye here. Just vibes and a very sure opponent 👀", mood: "surprised" },
  { text: "The ball mark says IN. The umpire says OUT. Classic.", mood: "angry" },
  { text: "Sign-in for qualies closes soon — don't sleep on it! ⏰", mood: "focus" },
  { text: "Alternate #7? Bring your racket anyway. You never know 🍀", mood: "wink" },
  { text: "Lucky loser = still lucky 😎", mood: "cool" },
  { text: "Pasta for lunch. Pasta for dinner. Pasta is my coach now 🍝", mood: "laugh" },
  { text: "Same hotel, same courts, same 3 restaurants. Week 6 💫", mood: "dizzy" },
  { text: "Third set at 2 pm in July? Pray for me ☀️", mood: "sad" },
  { text: "Clay in my socks since 2019 🧡", mood: "happy" },
  { text: "Hotel Wi-Fi works only in the lobby. Next to the vending machine.", mood: "sleepy" },
  { text: "Bagel for breakfast? I prefer to serve them 🥯 6-0", mood: "cool" },
  { text: "Who brought new balls? I only have the fuzzless ones 🎾", mood: "surprised" },
  { text: "Tiebreak at 5-5… my heart can't take it 😬", mood: "surprised" },
  { text: "Code violation: too much fun 🟨", mood: "laugh" },
  { text: "Vamos! Allez! Come on! Davai! Hajde! Let's go! 🗣️", mood: "focus" },
  { text: "Lost first round? Doubles is still on 💪", mood: "love" },
  { text: "My serve is 200 km/h. In my dreams.", mood: "sleepy" },
  { text: "Draw is out! Don't look… okay, look 👀", mood: "surprised" },
  { text: "Wildcards are for other people 🥲", mood: "sad" },
  { text: "Broke 3 strings this week. My stringer loves me 🧵", mood: "love" },
  { text: "Racket smash? Not on my watch 🙅", mood: "angry" },
  { text: "Foot fault! …just kidding 😜", mood: "wink" },
  { text: "1 ranking point = 1 step closer to Wimbledon 🌱", mood: "focus" },
  { text: "Airport, hotel, court, repeat ✈️🏨🎾", mood: "dizzy" },
  { text: "Quiet please… the avocado is thinking 🤫", mood: "focus" },
  { text: "Let! …wait, that was the net cord. Sorry 🙈", mood: "laugh" },
  { text: "Nobody: … Me at 30-40: “COME ON!!” 🗣️", mood: "angry" },
  { text: "If you're reading this, your opponent is stretching more than you 🧘", mood: "wink" },
  { text: "Remember: it's not a bad loss, it's “experience” 📈", mood: "cool" },
];

/** A line that depends on the time of day */
export function timePhrase(date = new Date()): OlegPhrase {
  const h = date.getHours();
  if (h < 5) return { text: "It's late! Go to sleep — you have a match tomorrow 😴", mood: "sleepy" };
  if (h < 9) return { text: "Morning practice? Respect 🌅", mood: "focus" };
  if (h < 12) return { text: "Order of play is out? Check your court! 📋", mood: "surprised" };
  if (h < 15) return { text: "Lunch time! Pasta again? 🍝", mood: "happy" };
  if (h < 19) return { text: "Matches still going… who's winning? 🎾", mood: "focus" };
  if (h < 22) return { text: "Ice bath or ice cream? I vote both 🍦", mood: "love" };
  return { text: "Stringing at midnight again? Same 🧵", mood: "sleepy" };
}

/** What Oleg says when you tap him while he peeks */
export const ticklePhrases: OlegPhrase[] = [
  { text: "Hehe, that tickles! 🥑", mood: "laugh" },
  { text: "Hey! I'm not a tennis ball! 🎾", mood: "angry" },
  { text: "Whoa… the court is spinning 💫", mood: "dizzy" },
  { text: "Again! Again! 😆", mood: "laugh" },
  { text: "Out! …oh, it was me 😳", mood: "surprised" },
  { text: "Careful, I bruise easily 🥑", mood: "sad" },
  { text: "Okay okay, I'm going! 👋", mood: "wink" },
  { text: "Boop! 💚", mood: "love" },
];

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
    ...tourPhrases,
  ];
}

export const boardPhrases: OlegPhrase[] = [
  { text: "Need a roommate? Post it here!", mood: "happy" },
  { text: "Looking for a partner? Tap “+ New post” 🎾", mood: "wink" },
  { text: "Who's stringing tonight? 🧵", mood: "surprised" },
  { text: "Ask someone to bring strings from home!", mood: "cool" },
  { text: "Landing at the airport? Share a taxi! 🚕", mood: "laugh" },
  { text: "Close your post when you found someone 👍", mood: "happy" },
  { text: "Splitting a room = more money for… more strings 🧵", mood: "wink" },
  { text: "Hitting partner wanted. Must not foot-fault 😜", mood: "laugh" },
  { text: "Selling an old racket? Someone here just broke theirs 😅", mood: "surprised" },
  { text: "Taxi from the airport costs how much?! Share it! 🚕💸", mood: "angry" },
];

export const chatPhrases: OlegPhrase[] = [
  { text: "Say hi to other players 👋", mood: "happy" },
  { text: "Ask who's arriving tomorrow!", mood: "wink" },
  { text: "Anyone up for practice at 9? 🎾", mood: "focus" },
  { text: "Lost your match? The chat is here for you 🥑", mood: "sad" },
  { text: "Try my stickers — tap 🥑 next to the message box!", mood: "love" },
  { text: "Ask where the good pizza is 🍕 Every place has one", mood: "laugh" },
  { text: "Ask who has a free court tomorrow 🎾", mood: "cool" },
];

export function profilePhrases(opts: { hasPhoto: boolean; saved: boolean }): OlegPhrase[] {
  const list: OlegPhrase[] = [];
  if (!opts.saved) list.push({ text: "Save your account so you don't lose me 🥺", mood: "sad" });
  list.push(opts.hasPhoto ? { text: "Nice photo! 😎", mood: "cool" } : { text: "Add a photo so players recognize you!", mood: "surprised" });
  list.push({ text: "Keep your WhatsApp up to date — partners will text you!", mood: "wink" });
  list.push({ text: "Good luck in the draw! 🍀", mood: "love" });
  list.push({ text: "Tap me in the Oleg card below — I have many faces 🎭", mood: "laugh" });
  list.push({ text: "Pick a headband colour. I'm a fashion avocado 😎", mood: "cool" });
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
  { text: "Has anyone seen my tennis ball? 🎾", mood: "sad" },
  ...tourPhrases,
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
