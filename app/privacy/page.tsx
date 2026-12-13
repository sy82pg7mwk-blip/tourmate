import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy Policy — TourMate" };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy">
      <p>
        This policy explains what information TourMate collects, why, and what you can do about it. We collect only what is
        needed for players to find and contact each other.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <b>Account:</b> your email address and password (the password is stored encrypted; nobody can read it).
        </li>
        <li>
          <b>Profile:</b> name, country, tour (men&apos;s / women&apos;s), the contacts you choose to add (WhatsApp number,
          Telegram, Instagram) and an optional photo.
        </li>
        <li>
          <b>What you post:</b> posts, chat messages, reports and feedback you send.
        </li>
        <li>
          <b>Technical data:</b> basic logs kept by our hosting providers (for example IP address and time of requests) for
          security and to keep the service running.
        </li>
      </ul>

      <h2>Who can see it</h2>
      <ul>
        <li>
          Your <b>name, country, tour, photo and contacts</b> are visible to other signed-in players — that is how they can
          message you. Only add contacts you are happy to share.
        </li>
        <li>
          Your <b>email address is not shown</b> to other players.
        </li>
        <li>Posts and chat messages are visible to all signed-in players.</li>
        <li>Reports and feedback are visible only to TourMate admins.</li>
      </ul>

      <h2>Why we use it</h2>
      <p>
        To run the service you asked for (your account, the board and the chat), to keep it safe (moderation, preventing
        spam and abuse) and to answer your feedback. We do not sell your data and we do not show ads.
      </p>

      <h2>Service providers</h2>
      <p>
        TourMate uses Supabase (database, login and photo storage), a web hosting provider (Netlify or Vercel) and Cloudflare
        Turnstile (a check at sign-up and log-in that protects against bots; it looks at technical signals from your browser,
        not at your account data) to run the site. They process data on our behalf. Data may be processed outside your country, including outside the EU, with
        the safeguards these providers offer.
      </p>

      <h2>Cookies and storage on your phone</h2>
      <p>
        We don&apos;t use advertising or tracking cookies. Your browser stores your login session and Oleg&apos;s settings
        locally so you stay signed in.
      </p>

      <h2>How long we keep it</h2>
      <p>
        As long as your account exists. When you delete your account (Profile → “Delete my account”), your profile, photo,
        posts, chat messages, reports and feedback are deleted. Backups and logs at our providers may keep copies for a short
        time before they expire.
      </p>

      <h2>Your rights</h2>
      <p>
        You can see and edit your profile at any time, and delete your account yourself. Depending on where you live (for
        example under the EU GDPR) you may also have the right to access, correct, export or restrict the use of your data,
        and to complain to your data protection authority. To make a request, use “Send feedback” in your Profile.
      </p>

      <h2>Children</h2>
      <p>TourMate is for players aged 16 and over, or younger players with permission from a parent or guardian.</p>

      <h2>Changes</h2>
      <p>
        We may update this policy; the date above shows the latest version. See also our <Link href="/terms">Terms of Use</Link>.
      </p>
    </LegalPage>
  );
}
