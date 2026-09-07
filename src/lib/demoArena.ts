import type { IconName } from "@/components/Icon";

// =====================================================================
// Demo data model for the G2X Arena page — mirrors the supplied "G2X
// Arena page" reference EXACTLY (converted from its green branding to our
// G2X blue). Used to fill sections we don't store yet (events, the
// achievements panel, featured players) and as a fallback for the
// tournament rails so the page always renders like the reference.
// =====================================================================

export type HeroPlayer = {
  name: string;
  verified: boolean;
  location: string;
  achievement: string;
  bannerUrl: string;
  href: string;
  stats: { label: string; value: string }[];
};

export type ArenaCard = {
  title: string;
  game: string;
  format: string;
  poster: string | null;
  accent: "green" | "red" | "gold";
  metaA?: string; // e.g. "20 / 20 Players"
  metaB?: string; // e.g. "Matchday 5"
  winner?: string;
  href: string;
};

export type UpcomingRow = { title: string; game: string; format: string; opensIn: string; day: string; month: string; href: string };
export type FeaturedPlayerRow = { rank: number; name: string; location: string; avatar: string | null; href: string };
export type EventRow = { icon: IconName; title: string; sub: string; day: string; month: string; time: string };

export const DEMO_HERO: HeroPlayer = {
  name: "DANIEL",
  verified: true,
  location: "Nigeria - Kano State",
  achievement: "G2X Kano Cup Champion",
  bannerUrl: "/brand/g2x-monthly-player.png",
  href: "/players",
  stats: [
    { label: "Tournaments", value: "12" },
    { label: "Matches Played", value: "86" },
    { label: "Matches Won", value: "61" },
    { label: "Win Rate", value: "70.9%" },
    { label: "Trophies", value: "4" },
  ],
};

export const DEMO_LIVE: ArenaCard[] = [
  { title: "G2X Kano Cup", game: "eFootball", format: "League", poster: null, accent: "green", metaA: "20 / 20 Players", metaB: "Matchday 5", href: "/arena/g2x-kano-cup" },
  { title: "G2X Lagos Cup", game: "eFootball", format: "Knockout", poster: null, accent: "red", metaA: "16 / 32 Players", metaB: "Round of 16", href: "/arena/g2x-lagos-cup" },
  { title: "G2X PUBG Battle", game: "PUBG Mobile", format: "Squad", poster: null, accent: "gold", metaA: "48 Teams", metaB: "Group Stage", href: "/arena/g2x-abuja-cup" },
];

export const DEMO_UPCOMING: UpcomingRow[] = [
  { title: "G2X Abuja Cup", game: "eFootball", format: "League", opensIn: "Registration opens in 2 days", day: "05", month: "JUN", href: "/arena/g2x-abuja-cup" },
  { title: "G2X Kaduna Cup", game: "EA FC 24", format: "Knockout", opensIn: "Registration opens in 9 days", day: "12", month: "JUN", href: "/arena/g2x-lagos-cup" },
  { title: "G2X Nigeria Championship", game: "eFootball", format: "League", opensIn: "Registration opens in 16 days", day: "19", month: "JUN", href: "/arena/g2x-kano-cup" },
];

export const DEMO_COMPLETED: ArenaCard[] = [
  { title: "G2X Abuja Cup", game: "eFootball", format: "League", poster: null, accent: "green", winner: "EMPIRE_X", href: "/arena/g2x-abuja-cup" },
  { title: "G2X Summer Cup", game: "EA FC 24", format: "Knockout", poster: null, accent: "red", winner: "KING_FC", href: "/arena/g2x-lagos-cup" },
  { title: "G2X PUBG Showdown", game: "PUBG Mobile", format: "Squad", poster: null, accent: "gold", winner: "VICTOR_SQUAD", href: "/arena/g2x-kano-cup" },
];

export const DEMO_FEATURED_PLAYERS: FeaturedPlayerRow[] = [
  { rank: 1, name: "DINOMAN", location: "Kano, Nigeria", avatar: "/brand/g2x-monthly-player.png", href: "/players" },
  { rank: 2, name: "EMPIRE_X", location: "Lagos, Nigeria", avatar: null, href: "/players" },
  { rank: 3, name: "KING_FC", location: "Abuja, Nigeria", avatar: null, href: "/players" },
  { rank: 4, name: "VICTOR_YT", location: "Kaduna, Nigeria", avatar: null, href: "/players" },
];

export const DEMO_EVENTS: EventRow[] = [
  { icon: "image", title: "G2X Community Night", sub: "Live Stream", day: "30", month: "MAY", time: "08:00 PM" },
  { icon: "gamepad", title: "G2X Creator Clash", sub: "Show Match", day: "31", month: "MAY", time: "07:00 PM" },
  { icon: "chat", title: "G2X Talk Show", sub: "Live on Discord", day: "02", month: "JUN", time: "09:00 PM" },
];
