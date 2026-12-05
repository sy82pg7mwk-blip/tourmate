"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { isConfigured, supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/types";

type AuthState = {
  userId: string | null;
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  userId: null,
  profile: null,
  loading: true,
  error: null,
  refreshProfile: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadProfile = useCallback(async (id: string) => {
    const { data, error } = await supabase().from("profiles").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    setProfile((data as Profile) ?? null);
  }, []);

  useEffect(() => {
    if (!isConfigured) {
      setError("not-configured");
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const sb = supabase();
        let { data } = await sb.auth.getSession();
        if (!data.session) {
          // First visit: create an anonymous account (no email, no password).
          const res = await sb.auth.signInAnonymously();
          if (res.error) throw res.error;
          data = { session: res.data.session! };
        }
        const id = data.session!.user.id;
        if (cancelled) return;
        setUserId(id);
        await loadProfile(id);
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (userId) await loadProfile(userId);
  }, [userId, loadProfile]);

  return (
    <AuthContext.Provider value={{ userId, profile, loading, error, refreshProfile }}>{children}</AuthContext.Provider>
  );
}
