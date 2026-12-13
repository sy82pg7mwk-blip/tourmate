"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "./AuthProvider";
import { AuthScreen } from "./AuthScreen";
import { Avatar } from "./Avatar";
import { BottomNav } from "./BottomNav";
import { OlegPeek } from "./OlegPeek";
import { ProfileForm } from "./ProfileForm";
import { Toaster } from "./Toast";
import { UnreadProvider } from "./Unread";
import { ErrorBox, Spinner } from "./ui";

function Header() {
  const { profile } = useAuth();
  return (
    <header className="sticky top-0 z-20 border-b border-court-700 bg-court-600 pt-[env(safe-area-inset-top)] text-white">
      <div className="mx-auto flex h-14 max-w-xl items-center gap-2 px-4">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <span className="inline-block h-5 w-5 rounded-full bg-ball ring-2 ring-white/70" />
          TourMate
        </Link>
        {profile ? (
          // Profile is also reachable from the top, in case something covers the bottom bar
          <Link href="/profile" className="ml-auto flex items-center gap-2 rounded-full py-1 pr-1 pl-3 text-sm font-medium hover:bg-white/10" aria-label="My profile">
            <span className="max-w-[9rem] truncate">{profile.name}</span>
            <span className="rounded-full ring-2 ring-white/70">
              <Avatar name={profile.name} url={profile.avatar_url} size={32} />
            </span>
          </Link>
        ) : (
          <span className="ml-auto text-xs text-court-100">ITF players&apos; board</span>
        )}
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { loading, error, profile, userId, signOut } = useAuth();
  const path = usePathname();
  const isPublic = path === "/terms" || path === "/privacy";

  let content: React.ReactNode;
  if (isPublic) {
    content = children;
  } else if (loading) {
    content = <Spinner label="Loading…" />;
  } else if (error === "not-configured") {
    content = (
      <ErrorBox>
        Supabase keys are missing. Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
        (see README), then restart / redeploy.
      </ErrorBox>
    );
  } else if (!userId) {
    content = <AuthScreen />;
  } else if (error) {
    content = (
      <div className="space-y-3">
        <ErrorBox>Could not load your profile: {error}</ErrorBox>
        <button className="btn-secondary w-full" onClick={() => location.reload()}>
          Try again
        </button>
      </div>
    );
  } else if (!profile) {
    content = (
      <div className="space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Your profile</h1>
          <p className="mt-1 text-sm text-gray-600">Tell other players who you are — it takes 30 seconds.</p>
        </div>
        <div className="card">
          <ProfileForm submitLabel="Start" onSaved={() => {}} />
        </div>
        <button className="w-full text-center text-sm text-gray-500" onClick={signOut}>
          Log out
        </button>
      </div>
    );
  } else {
    content = children;
  }

  // a place chat opens full-screen, like a messenger (own header, no bottom bar)
  const fullScreen = /^\/place\/[^/]+\/chat$/.test(path) && Boolean(profile);
  if (fullScreen) {
    return (
      <UnreadProvider>
        {content}
        <Toaster />
      </UnreadProvider>
    );
  }

  return (
    <UnreadProvider>
      <Header />
      <main className="mx-auto max-w-xl px-4 pt-4 pb-28">{content}</main>
      {profile && <BottomNav />}
      {profile && <OlegPeek />}
      <Toaster />
    </UnreadProvider>
  );
}
