import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { AppShell } from "@/components/AppShell";
import { ServiceWorker } from "@/components/ServiceWorker";

const DESCRIPTION =
  "Find a roommate, share a taxi, a hitting partner or a stringer at ITF tournaments. Board and live chat for each tournament place.";

// Site address for link previews (WhatsApp / Telegram). Netlify sets URL, Vercel sets VERCEL_PROJECT_PRODUCTION_URL.
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "TourMate — ITF players' board",
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: "TourMate",
    title: "TourMate — ITF players' board",
    description: DESCRIPTION,
    url: "/",
  },
  twitter: { card: "summary_large_image", title: "TourMate — ITF players' board", description: DESCRIPTION },
  applicationName: "TourMate",
  appleWebApp: { capable: true, title: "TourMate", statusBarStyle: "default" },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#158448",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content", // Android: the keyboard shrinks the page, the chat input stays visible
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* data-tm marks our app — anything outside it (e.g. a host's badge) is detected by lib/overlay.ts */}
        <div data-tm>
          <AuthProvider>
            <AppShell>{children}</AppShell>
          </AuthProvider>
          <ServiceWorker />
        </div>
      </body>
    </html>
  );
}
