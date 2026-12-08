/**
 * Remembers in this browser that the player still has to choose a password
 * (after confirming a new email, or after "Forgot password?").
 */
const KEY = "tourmate-set-password";

export function needsPasswordFlag(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

export function setNeedsPasswordFlag(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    /* storage blocked — the in-memory state still works */
  }
}

/** Where the links in confirmation / reset emails send the player back to. */
export function siteUrl(): string {
  return typeof window === "undefined" ? "" : window.location.origin;
}
