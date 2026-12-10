import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { ConditionalFooter } from "@/components/ConditionalFooter";
import { SupportWidget } from "@/components/SupportWidget";
import { NotificationPrompt } from "@/components/NotificationPrompt";
import { PresenceHeartbeat } from "@/components/PresenceHeartbeat";
import { createClient } from "@/lib/supabase/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";
import { getUnreadCount } from "@/lib/notifications";
import { getMyActiveTournamentHubPath } from "@/lib/tournaments";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://g2x-gaming-exchang.netlify.app";
const SITE_DESCRIPTION =
  "G2X — The Gaming Exchange. A competitive gaming platform where players connect, compete, trade and build their gaming identity. From tournaments and player rankings to a trusted marketplace for gaming accounts and digital gaming assets.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "G2X The Gaming Exchange",
    template: "%s · G2X",
  },
  description: SITE_DESCRIPTION,
  applicationName: "G2X",
  appleWebApp: { capable: true, title: "G2X", statusBarStyle: "black-translucent" },
  icons: {
    icon: "/icon.svg",
    apple: "/brand/apple-touch-icon.png",
  },
  keywords: [
    "gaming marketplace",
    "buy gaming accounts",
    "sell gaming accounts",
    "eFootball accounts",
    "PUBG accounts",
    "trade game accounts",
    "G2X",
    "Nigeria gaming marketplace",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "G2X The Gaming Exchange",
    title: "G2X The Gaming Exchange",
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    images: [{ url: "/brand/g2x-hero.png", width: 1200, height: 630, alt: "G2X The Gaming Exchange" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "G2X The Gaming Exchange",
    description: SITE_DESCRIPTION,
    images: ["/brand/g2x-hero.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large" },
  },
};

export const viewport: Viewport = {
  themeColor: "#0B1220",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  type LayoutUser = {
    id: string;
    email?: string | null;
    user_metadata?: { display_name?: string };
  };
  let user: LayoutUser | null = null;
  let isAdmin = false;
  let avatarUrl: string | null = null;
  let profileName: string | null = null;
  let unreadCount = 0;
  let tournamentHubHref: string | null = null;

  if (getSupabasePublicEnv()) {
    try {
      const supabase = await createClient();
      const {
        data: { user: authedUser },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) throw userError;
      user = authedUser;

      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role, avatar_url, display_name")
          .eq("id", user.id)
          .maybeSingle();
        isAdmin = profile?.role === "admin";
        avatarUrl = profile?.avatar_url ?? null;
        profileName = profile?.display_name ?? null;
        unreadCount = await getUnreadCount();
        tournamentHubHref = await getMyActiveTournamentHubPath().catch(() => null);
      }
    } catch {
      // Stale cookies or Supabase unreachable — render logged-out instead of 500.
    }
  }

  const displayName =
    profileName ??
    (user?.user_metadata?.display_name as string | undefined) ??
    user?.email?.split("@")[0];

  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col overflow-x-hidden">
        <Navbar
          isLoggedIn={!!user}
          displayName={displayName ?? null}
          isAdmin={isAdmin}
          avatarUrl={avatarUrl}
          unreadCount={unreadCount}
          userId={user?.id ?? null}
          tournamentHubHref={tournamentHubHref}
        />
        <main className="min-w-0 flex-1">{children}</main>
        <ConditionalFooter />
        {user && <SupportWidget userId={user.id} />}
        {user && <PresenceHeartbeat />}
        <NotificationPrompt />
      </body>
    </html>
  );
}
