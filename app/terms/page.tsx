import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata: Metadata = { title: "Terms of Use — TourMate" };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Use">
      <p>
        TourMate is a free community board that helps tennis players at ITF tournaments find roommates, shared transfers,
        hitting partners, stringers and gear. By creating an account you agree to these terms.
      </p>

      <h2>1. Not affiliated with the ITF</h2>
      <p>
        TourMate is an independent project. It is not affiliated with, endorsed by or connected to the International Tennis
        Federation (ITF), any national federation or any tournament organiser.
      </p>

      <h2>2. Who can use TourMate</h2>
      <p>
        You must be at least 16 years old, or have permission from a parent or guardian. You are responsible for your account
        and for keeping your password safe. Use your real first name so other players can recognise you.
      </p>

      <h2>3. Be a good teammate</h2>
      <ul>
        <li>Be respectful. No harassment, hate speech, threats or sexual content.</li>
        <li>No spam, advertising unrelated to players&apos; needs, or fake posts.</li>
        <li>No scams. Don&apos;t ask for money upfront from people you haven&apos;t met.</li>
        <li>Don&apos;t sell anything illegal, counterfeit or prohibited (including medicines or anti-doping prohibited substances).</li>
        <li>Don&apos;t share other people&apos;s personal data without their permission.</li>
        <li>No match-fixing, betting offers or anything that breaks the Tennis Anti-Corruption rules.</li>
      </ul>

      <h2>4. Deals between players are your own</h2>
      <p>
        Sharing a room, a taxi, buying strings or paying for stringing are agreements between you and the other player.
        TourMate is not a party to them, does not handle payments and cannot guarantee anyone&apos;s identity, behaviour or
        reliability. Meet in public places, agree on prices in advance and use common sense.
      </p>

      <h2>5. Your content</h2>
      <p>
        You keep ownership of what you post (texts, photos, messages). You allow TourMate to store and show it to other
        signed-in players so the service can work. Anyone can report a post or message; admins may remove content or close
        accounts that break these terms, without notice.
      </p>

      <h2>6. Deleting your account</h2>
      <p>
        You can delete your account at any time in Profile → “Delete my account”. Your profile, photo, posts and chat
        messages are deleted.
      </p>

      <h2>7. No warranty</h2>
      <p>
        TourMate is provided “as is”, free of charge, without any warranty. It may change, have errors or stop working. To
        the extent allowed by law, we are not liable for losses arising from using TourMate or from dealings between players.
      </p>

      <h2>8. Changes and contact</h2>
      <p>
        We may update these terms; the date above shows the latest version. Questions? Use “Send feedback” in your Profile.
        See also our <Link href="/privacy">Privacy Policy</Link>.
      </p>
    </LegalPage>
  );
}
