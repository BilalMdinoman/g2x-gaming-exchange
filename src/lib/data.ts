// =============================================================
// DEMO / SEED DATA  (clearly labeled, replaced by Supabase later)
// Games are modeled as records with flexible attributes so new
// games can be added without a code rewrite (spec §11, §45).
// =============================================================

/** A secure account-info field the seller must fill in before publishing. */
export type AccountInfoField = {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  /** render as a larger text area instead of a single-line input */
  multiline?: boolean;
};

export type Game = {
  slug: string;
  name: string;
  icon: string; // deprecated, kept for shape; UI uses monograms
  blurb: string;
  /** attribute keys this game exposes on listings */
  attributes: string[];
  /**
   * Whether this game uses the guided/assisted handover flow (buyer requests
   * login + account-change verification codes from the seller in the order
   * panel). Only turn this on once a game's real transfer process is known.
   */
  assistedHandover: boolean;
  /** Secure account access info the seller must provide (never shown publicly). */
  accountInfo: AccountInfoField[];
};

export type Seller = {
  id: string;
  username: string;
  displayName: string;
  joined: string; // ISO date
  rating: number; // 0-5
  completedTransactions: number;
  verified: boolean;
};

export type ListingStatus =
  | "ACTIVE"
  | "PENDING_REVIEW"
  | "SOLD"
  | "DRAFT";

export type Listing = {
  id: string;
  gameSlug: string;
  title: string;
  price: number;
  platform: string;
  status: ListingStatus;
  verified: boolean;
  featured: boolean;
  sellerId: string;
  images: string[];
  /** flexible per-game attributes */
  attributes: Record<string, string | number>;
  description: string;
  createdAt: string;
};

export const GAMES: Game[] = [
  {
    slug: "efootball",
    name: "eFootball",
    icon: "",
    blurb: "Elite squads, top-rated players and stacked accounts.",
    attributes: ["Overall Rating", "Account Level", "Featured Players", "Coins", "GP"],
    assistedHandover: true,
    accountInfo: [
      {
        key: "login_method",
        label: "Login method",
        placeholder: "e.g. Konami ID, Google, Apple, Facebook, X",
        required: true,
      },
      {
        key: "login_id",
        label: "Login email / ID",
        placeholder: "The email or ID used to sign in",
        required: true,
      },
      {
        key: "password",
        label: "Password",
        placeholder: "Current account password",
        required: true,
      },
      {
        key: "recovery_email",
        label: "Recovery email (if any)",
        placeholder: "Backup / recovery email on the account",
      },
      {
        key: "notes",
        label: "Handover notes",
        placeholder:
          "Anything the buyer needs to complete the login and account change, e.g. where the verification code is sent.",
        multiline: true,
      },
    ],
  },
  {
    slug: "pubg",
    name: "PUBG",
    icon: "",
    blurb: "Ranked accounts, rare skins and loaded loadouts.",
    attributes: ["Account Level", "Rank", "Skins", "Region", "Weapons"],
    // PUBG's real transfer process differs from eFootball — no assisted
    // verification workflow until it has been researched and confirmed.
    assistedHandover: false,
    accountInfo: [
      {
        key: "login_method",
        label: "Login method",
        placeholder: "e.g. Google, Facebook, X, email",
        required: true,
      },
      {
        key: "login_id",
        label: "Login email / ID",
        placeholder: "The email or ID used to sign in",
        required: true,
      },
      {
        key: "password",
        label: "Password",
        placeholder: "Current account password",
        required: true,
      },
      {
        key: "notes",
        label: "Handover notes",
        placeholder: "Anything the buyer needs to access and secure the account.",
        multiline: true,
      },
    ],
  },
];

export const SELLERS: Seller[] = [
  {
    id: "s1",
    username: "dinoman",
    displayName: "Dinoman",
    joined: "2025-03-11",
    rating: 4.9,
    completedTransactions: 128,
    verified: true,
  },
  {
    id: "s2",
    username: "zaraplays",
    displayName: "ZaraPlays",
    joined: "2025-06-02",
    rating: 4.7,
    completedTransactions: 54,
    verified: true,
  },
  {
    id: "s3",
    username: "kano_gamer",
    displayName: "KanoGamer",
    joined: "2025-09-20",
    rating: 4.8,
    completedTransactions: 37,
    verified: false,
  },
];

const IMG = {
  efootball1:
    "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?w=900&q=80",
  efootball2:
    "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=900&q=80",
  pubg1:
    "https://images.unsplash.com/photo-1542751371-adc38448a05e?w=900&q=80",
  pubg2:
    "https://images.unsplash.com/photo-1493711662062-fa541adb3fc8?w=900&q=80",
  controller:
    "https://images.unsplash.com/photo-1600861194942-f883de0dfe96?w=900&q=80",
};

export const LISTINGS: Listing[] = [
  {
    id: "TG-10482",
    gameSlug: "efootball",
    title: "eFootball Elite Account, Stacked Squad",
    price: 15000,
    platform: "Android",
    status: "ACTIVE",
    verified: true,
    featured: true,
    sellerId: "s1",
    images: [IMG.efootball1, IMG.controller, IMG.efootball2],
    attributes: {
      "Overall Rating": 103,
      "Account Level": 45,
      "Featured Players": 5,
      Coins: 12000,
      GP: 480000,
    },
    description:
      "Well-maintained eFootball account with five featured players and a high overall rating. Clean history, no bans. Full email access handed over on completion.",
    createdAt: "2026-08-05",
  },
  {
    id: "TG-10483",
    gameSlug: "pubg",
    title: "PUBG Mobile, Conqueror Account, Rare Skins",
    price: 42000,
    platform: "Android and iOS",
    status: "ACTIVE",
    verified: true,
    featured: true,
    sellerId: "s2",
    images: [IMG.pubg1, IMG.pubg2, IMG.controller],
    attributes: {
      "Account Level": 71,
      Rank: "Conqueror",
      Skins: "Glacier M416, Pharaoh X-Suit",
      Region: "Asia",
      Weapons: "Mythic set",
    },
    description:
      "High-tier PUBG Mobile account with mythic outfits and a Conqueror rank. Linked accounts removable on transfer. Detailed inventory available on request.",
    createdAt: "2026-08-08",
  },
  {
    id: "TG-10484",
    gameSlug: "efootball",
    title: "eFootball Starter, Great Value Squad",
    price: 6500,
    platform: "Android",
    status: "ACTIVE",
    verified: false,
    featured: true,
    sellerId: "s3",
    images: [IMG.efootball2, IMG.efootball1],
    attributes: {
      "Overall Rating": 92,
      "Account Level": 28,
      "Featured Players": 2,
      Coins: 3000,
      GP: 120000,
    },
    description:
      "Affordable eFootball account, perfect for getting started with a solid base squad. Clean account, full handover.",
    createdAt: "2026-08-10",
  },
  {
    id: "TG-10485",
    gameSlug: "pubg",
    title: "PUBG Mobile, Ace Tier, Season Rewards",
    price: 18500,
    platform: "Android",
    status: "ACTIVE",
    verified: true,
    featured: true,
    sellerId: "s1",
    images: [IMG.pubg2, IMG.pubg1],
    attributes: {
      "Account Level": 55,
      Rank: "Ace",
      Skins: "Multiple legendary outfits",
      Region: "Asia",
      Weapons: "Upgraded AKM & M416",
    },
    description:
      "Ace-tier PUBG Mobile account with several seasons of rewards and legendary outfits. Ready for immediate handover.",
    createdAt: "2026-08-11",
  },
  {
    id: "TG-10486",
    gameSlug: "efootball",
    title: "eFootball Pro, Max Coins Bundle",
    price: 24000,
    platform: "iOS",
    status: "ACTIVE",
    verified: true,
    featured: false,
    sellerId: "s2",
    images: [IMG.controller, IMG.efootball1],
    attributes: {
      "Overall Rating": 101,
      "Account Level": 40,
      "Featured Players": 4,
      Coins: 25000,
      GP: 600000,
    },
    description:
      "Loaded eFootball account with a large coin balance and strong squad depth. Verified seller with fast delivery.",
    createdAt: "2026-08-09",
  },
  {
    id: "TG-10487",
    gameSlug: "pubg",
    title: "PUBG Mobile, Collector Account",
    price: 68000,
    platform: "Android and iOS",
    status: "ACTIVE",
    verified: true,
    featured: false,
    sellerId: "s3",
    images: [IMG.pubg1, IMG.controller],
    attributes: {
      "Account Level": 80,
      Rank: "Conqueror",
      Skins: "Full mythic collection",
      Region: "Global",
      Weapons: "Multiple maxed mythics",
    },
    description:
      "Rare collector's PUBG Mobile account with an extensive mythic wardrobe and maxed weapons. Serious buyers only.",
    createdAt: "2026-08-07",
  },
];

// ---- helpers ---------------------------------------------------

export function getGame(slug: string) {
  return GAMES.find((g) => g.slug === slug);
}

export function getSeller(id: string) {
  return SELLERS.find((s) => s.id === id);
}

export function getListing(id: string) {
  return LISTINGS.find((l) => l.id === id);
}

export function getFeatured() {
  return LISTINGS.filter((l) => l.featured && l.status === "ACTIVE");
}
