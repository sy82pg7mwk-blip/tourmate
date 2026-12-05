import { createClient, SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True when the two Supabase keys were added (in .env.local or in Vercel). */
export const isConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (!client) {
    if (!url || !key) throw new Error("Supabase keys are missing");
    client = createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "tourmate-auth" },
    });
  }
  return client;
}
