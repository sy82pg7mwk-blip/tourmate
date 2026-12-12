/** What Oleg says on different screens. Feel free to add your own lines! */

export function homePhrases(name?: string) {
  const first = name ? name.split(" ")[0] : "";
  return [
    first ? `Hi ${first}! Where are you playing this week? 🎾` : "Hi! I'm Oleg 🥑 Where are you playing this week?",
    "Looking for a hitting partner? Pick a place!",
    "Sharing a taxi = more money for strings 😉",
    "M15 today, Grand Slam tomorrow!",
    "Did you pack enough overgrips? Me neither.",
    "I've been on tour since kindergarten 🥑",
    "Tap a place — someone there needs a roommate!",
  ];
}

export const boardPhrases = [
  "Need a roommate? Post it here!",
  "Looking for a partner? Tap “+ New post” 🎾",
  "Who's stringing tonight? 🧵",
  "Ask someone to bring strings from home!",
  "Landing at the airport? Share a taxi! 🚕",
  "Close your post when you found someone 👍",
];

export const chatPhrases = [
  "Say hi to other players 👋",
  "Ask who's arriving tomorrow!",
  "Anyone up for practice at 9? 🎾",
  "Lost your match? The chat is here for you 🥑",
];

export function profilePhrases(opts: { hasPhoto: boolean; saved: boolean }) {
  const list: string[] = [];
  if (!opts.saved) list.push("Save your account so you don't lose me 🥺");
  list.push(opts.hasPhoto ? "Nice photo! 😎" : "Add a photo so players recognize you!");
  list.push("Keep your WhatsApp up to date — partners will text you!");
  list.push("Good luck in the draw! 🍀");
  return list;
}
