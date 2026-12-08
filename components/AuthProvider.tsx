"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { isConfigured, supabase } from "@/lib/supabase";
import type { Profile } from "@/lib/types";
import { needsPasswordFlag, setNeedsPasswordFlag } from "@/lib/passwordFlag";

type AuthState = {
  userId: string | null;
  email: string | null;
  /** true for old accounts created without email (they should "Save my account") */
  isAnonymous: boolean;
  /** email waiting for confirmation (link sent, not opened yet) */
  pendingEmail: string | null;
  /** true when the player must choose a password (after confirming email / "Forgot password?") */
  needsPassword: boolean;
  /** show the "Choose a password" form (also used for "Change password") */
  askPassword: () => void;
  /** call after the password was saved, or to cancel */
  passwordSet: () => void;
  profile: Profile | null;
  loading: boolean;
  error: string | null;
  refreshProfile: () => Promise<void>;
  /** Re-read the account from Supabase (after "Save my account") */
  refreshUser: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState>({
  userId: null,
  email: null,
  isAnonymous: false,
  pendingEmail: null,
  needsPassword: false,
  askPassword: () => {},
  passwordSet: () => {},
  profile: null,
  loading: true,
  error: null,
  refreshProfile: async () => {},
  refreshUser: async () => {},
  signOut: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needsPassword, setNeedsPassword] = useState(false);

  const askPassword = useCallback(() => {
    setNeedsPasswordFlag(true);
    setNeedsPassword(true);
  }, []);
  const passwordSet = useCallback(() => {
    setNeedsPasswordFlag(false);
    setNeedsPassword(false);
  }, []);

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
    const sb = supabase();
    let currentId: string | null = null;

    // Called on start and every time the player logs in / logs out.
    const apply = async (u: User | null) => {
      setUser(u);
      // A confirmed (non-anonymous) account that still has to choose a password
      setNeedsPassword(Boolean(u && !u.is_anonymous && needsPasswordFlag()));
      if (u?.id === currentId) return;
      currentId = u?.id ?? null;
      if (!u) {
        setProfile(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        await loadProfile(u.id);
        setError(null);
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    };

    sb.auth.getSession().then(({ data }) => apply(data.session?.user ?? null));
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      // Opened the "Reset password" link from the email
      if (event === "PASSWORD_RECOVERY") setNeedsPasswordFlag(true);
      // run outside the auth callback (Supabase recommends not awaiting inside it)
      setTimeout(() => apply(session?.user ?? null), 0);
    });
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (user) await loadProfile(user.id);
  }, [user, loadProfile]);

  const refreshUser = useCallback(async () => {
    const { data } = await supabase().auth.refreshSession();
    if (data.user) {
      setUser(data.user);
      setNeedsPassword(!data.user.is_anonymous && needsPasswordFlag());
    }
  }, []);

  const signOut = useCallback(async () => {
    await supabase().auth.signOut();
    passwordSet();
    setUser(null);
    setProfile(null);
  }, [passwordSet]);

  return (
    <AuthContext.Provider
      value={{
        userId: user?.id ?? null,
        email: user?.email || null,
        isAnonymous: Boolean(user?.is_anonymous),
        pendingEmail: user?.new_email || null,
        needsPassword,
        askPassword,
        passwordSet,
        profile,
        loading,
        error,
        refreshProfile,
        refreshUser,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
