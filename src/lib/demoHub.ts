// Demo data for the private Tournament Hub (participants-only dashboard).
// Real data gets wired in later — this drives the exact UI from the design.

export type HubTeam = { name: string; club: string; playerId?: string; avatarUrl?: string | null };
export type HubFixture = {
  home: string;
  homeClub: string;
  away: string;
  awayClub: string;
  homePlayerId?: string;
  awayPlayerId?: string;
  homeAvatarUrl?: string | null;
  awayAvatarUrl?: string | null;
  homeScore: number | null;
  awayScore: number | null;
  status: "completed" | "scheduled";
  time?: string;
  mine?: boolean;
};
export type HubStanding = {
  pos: number;
  player: string;
  playerId?: string;
  avatarUrl?: string | null;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
  mine?: boolean;
};
export type HubResult = {
  matchday: string;
  home: string;
  homeClub: string;
  away: string;
  awayClub: string;
  homePlayerId?: string;
  awayPlayerId?: string;
  homeAvatarUrl?: string | null;
  awayAvatarUrl?: string | null;
  homeScore: number | null;
  awayScore: number | null;
  date: string;
  verified: boolean;
  upcoming?: boolean;
  mine?: boolean;
};

export const HUB = {
  tournament: {
    name: "G2X Kano Cup",
    subtitle: "eFootball Tournament",
    game: "eFootball",
    location: "Kano State, Nigeria",
    dates: "27 Aug – 5 Sep, 2024",
    status: "LIVE",
    format: "Group + Knockout",
    formatType: "group_knockout" as "group_knockout" | "league",
    players: 16,
    entryFee: "₦1,500",
    prizePool: "₦25,000",
    statusLabel: "Closed",
    organizer: "G2X Gaming",
  },
  me: { name: "G2X Player", username: "g2xplayer", club: "Kano Kings FC", verified: true },
  myStats: { matches: 2, wins: 1, draws: 0, losses: 1, points: 3, position: "4th" },
  nextMatch: {
    matchday: "Matchday 3",
    home: { name: "G2X Player", club: "Kano Kings FC" } as HubTeam,
    away: { name: "ShadowPlay", club: "Shadow FC" } as HubTeam,
    when: "Today",
    time: "8:00 PM",
  },
  fixtures: [
    { home: "G2X Player", homeClub: "Kano Kings FC", away: "Kano Strikers", awayClub: "Strikers FC", homeScore: 2, awayScore: 1, status: "completed", mine: true },
    { home: "Delta Force", homeClub: "Delta FC", away: "Goal Hunters", awayClub: "Hunters FC", homeScore: 0, awayScore: 0, status: "completed" },
    { home: "ShadowPlay", homeClub: "Shadow FC", away: "BlueLock FC", awayClub: "BlueLock", homeScore: null, awayScore: null, status: "scheduled", time: "6:00 PM" },
    { home: "Kings United", homeClub: "Kings FC", away: "The Legends", awayClub: "Legends FC", homeScore: null, awayScore: null, status: "scheduled", time: "9:45 PM" },
  ] as HubFixture[],
  standings: [
    { pos: 1, player: "Delta Force", p: 2, w: 2, d: 0, l: 0, gf: 5, ga: 1, gd: 4, pts: 6 },
    { pos: 2, player: "Kings United", p: 2, w: 2, d: 0, l: 0, gf: 7, ga: 1, gd: 6, pts: 6 },
    { pos: 3, player: "Goal Hunters", p: 2, w: 1, d: 1, l: 0, gf: 4, ga: 2, gd: 2, pts: 4 },
    { pos: 4, player: "G2X Player", p: 2, w: 1, d: 0, l: 1, gf: 4, ga: 1, gd: 3, pts: 3, mine: true },
    { pos: 5, player: "ShadowPlay", p: 2, w: 0, d: 1, l: 1, gf: 1, ga: 3, gd: -2, pts: 1 },
    { pos: 6, player: "Kano Strikers", p: 2, w: 0, d: 0, l: 2, gf: 1, ga: 5, gd: -4, pts: 0 },
  ] as HubStanding[],
  results: [
    { matchday: "Matchday 2", home: "G2X Player", homeClub: "Kano Kings FC", away: "Kano Strikers", awayClub: "Strikers FC", homeScore: 2, awayScore: 1, date: "27 Aug, 8:30 PM", verified: true, mine: true },
    { matchday: "Matchday 2", home: "Delta Force", homeClub: "Delta FC", away: "Goal Hunters", awayClub: "Hunters FC", homeScore: 0, awayScore: 0, date: "27 Aug, 8:30 PM", verified: true },
    { matchday: "Matchday 2", home: "ShadowPlay", homeClub: "Shadow FC", away: "BlueLock FC", awayClub: "BlueLock", homeScore: null, awayScore: null, date: "Upcoming", verified: false, upcoming: true },
    { matchday: "Matchday 1", home: "Kings United", homeClub: "Kings FC", away: "The Legends", awayClub: "Legends FC", homeScore: 1, awayScore: 0, date: "26 Aug, 7:00 PM", verified: true },
    { matchday: "Matchday 1", home: "G2X Player", homeClub: "Kano Kings FC", away: "Goal Hunters", awayClub: "Hunters FC", homeScore: 2, awayScore: 2, date: "26 Aug, 8:30 PM", verified: true, mine: true },
  ] as HubResult[],
  topScorers: [
    { pos: 1, player: "G2X Player", goals: 7, mine: true },
    { pos: 2, player: "Delta Force", goals: 6 },
    { pos: 3, player: "Kings United", goals: 5 },
    { pos: 4, player: "Goal Hunters", goals: 4 },
    { pos: 5, player: "ShadowPlay", goals: 3 },
  ],
  topAssists: [
    { pos: 1, player: "Kings United", assists: 5 },
    { pos: 2, player: "G2X Player", assists: 4, mine: true },
    { pos: 3, player: "Goal Hunters", assists: 3 },
    { pos: 4, player: "Delta Force", assists: 2 },
    { pos: 5, player: "BlueLock FC", assists: 2 },
  ],
  announcements: [
    { title: "Matchday 3 begins today!", body: "All fixtures for matchday 3 are now live. Check your schedule.", time: "2 hours ago" },
    { title: "Submit results after each match", body: "All players must submit results after each match for verification.", time: "1 day ago" },
    { title: "Disconnection policy", body: "Please check the rules for disconnection cases before you play.", time: "2 days ago" },
  ],
  chat: [
    { user: "Admin G2X", admin: true, text: "Good luck to all players in matchday 3! 🔥", time: "2:45 PM" },
    { user: "Kano Kings FC", admin: false, text: "Let's go 💪", time: "2:46 PM" },
    { user: "ShadowPlay", admin: false, text: "Ready for the game!", time: "2:47 PM" },
  ],
  players: [
    { name: "Delta Force", club: "Delta FC" },
    { name: "Kings United", club: "Kings FC" },
    { name: "Goal Hunters", club: "Hunters FC" },
    { name: "G2X Player", club: "Kano Kings FC", mine: true },
    { name: "ShadowPlay", club: "Shadow FC" },
    { name: "Kano Strikers", club: "Strikers FC" },
    { name: "BlueLock FC", club: "BlueLock" },
    { name: "The Legends", club: "Legends FC" },
  ],
  rules: [
    "All matches are 1v1, 6-minute halves on Standard settings.",
    "Submit your result with a screenshot immediately after each match.",
    "Your opponent must confirm the result, or an admin will review it.",
    "Disconnections after 70th minute count as the current score.",
    "No-shows forfeit the match 3–0 after a 10-minute grace period.",
    "Top 4 players from the group advance to the knockout stage.",
    "Admin decisions on all disputes are final.",
  ],
};

export const MATCHDAYS = ["Matchday 1", "Matchday 2", "Matchday 3"];

// ---- Group + Knockout data (complete tournament, G2X Player = champion) ----
export const GROUPS: { name: string; rows: HubStanding[] }[] = [
  {
    name: "Group A",
    rows: [
      { pos: 1, player: "G2X Player", p: 3, w: 3, d: 0, l: 0, gf: 7, ga: 2, gd: 5, pts: 9, mine: true },
      { pos: 2, player: "Delta Force", p: 3, w: 2, d: 0, l: 1, gf: 6, ga: 4, gd: 2, pts: 6 },
      { pos: 3, player: "ShadowPlay", p: 3, w: 1, d: 0, l: 2, gf: 3, ga: 5, gd: -2, pts: 3 },
      { pos: 4, player: "Kano Strikers", p: 3, w: 0, d: 0, l: 3, gf: 2, ga: 7, gd: -5, pts: 0 },
    ],
  },
  {
    name: "Group B",
    rows: [
      { pos: 1, player: "Kings United", p: 3, w: 2, d: 1, l: 0, gf: 7, ga: 2, gd: 5, pts: 7 },
      { pos: 2, player: "Goal Hunters", p: 3, w: 2, d: 0, l: 1, gf: 5, ga: 3, gd: 2, pts: 6 },
      { pos: 3, player: "BlueLock FC", p: 3, w: 1, d: 0, l: 2, gf: 3, ga: 5, gd: -2, pts: 3 },
      { pos: 4, player: "The Legends", p: 3, w: 0, d: 1, l: 2, gf: 2, ga: 7, gd: -5, pts: 1 },
    ],
  },
];

export type BracketMatch = { round: string; home: string; away: string; homeScore: number | null; awayScore: number | null; winner: string | null; note?: string };
export const BRACKET: BracketMatch[] = [
  { round: "Semi-Final 1", home: "G2X Player", away: "Goal Hunters", homeScore: 3, awayScore: 1, winner: "G2X Player" },
  { round: "Semi-Final 2", home: "Kings United", away: "Delta Force", homeScore: 2, awayScore: 2, winner: "Kings United", note: "Kings United won 4-3 on penalties" },
  { round: "Final", home: "G2X Player", away: "Kings United", homeScore: 2, awayScore: 1, winner: "G2X Player" },
];
export const CHAMPION = "G2X Player";

// Full schedule for the "View Full Fixtures" page (group stage + knockout).
export const FULL_SCHEDULE: { round: string; fixtures: HubFixture[] }[] = [
  {
    round: "Matchday 1",
    fixtures: [
      { home: "G2X Player", homeClub: "Kano Kings FC", away: "Kano Strikers", awayClub: "Strikers FC", homeScore: 2, awayScore: 0, status: "completed", mine: true },
      { home: "Delta Force", homeClub: "Delta FC", away: "ShadowPlay", awayClub: "Shadow FC", homeScore: 3, awayScore: 1, status: "completed" },
      { home: "Kings United", homeClub: "Kings FC", away: "The Legends", awayClub: "Legends FC", homeScore: 3, awayScore: 0, status: "completed" },
      { home: "Goal Hunters", homeClub: "Hunters FC", away: "BlueLock FC", awayClub: "BlueLock", homeScore: 2, awayScore: 1, status: "completed" },
    ],
  },
  {
    round: "Matchday 2",
    fixtures: [
      { home: "G2X Player", homeClub: "Kano Kings FC", away: "ShadowPlay", awayClub: "Shadow FC", homeScore: 3, awayScore: 1, status: "completed", mine: true },
      { home: "Delta Force", homeClub: "Delta FC", away: "Kano Strikers", awayClub: "Strikers FC", homeScore: 2, awayScore: 1, status: "completed" },
      { home: "Kings United", homeClub: "Kings FC", away: "BlueLock FC", awayClub: "BlueLock", homeScore: 2, awayScore: 2, status: "completed" },
      { home: "Goal Hunters", homeClub: "Hunters FC", away: "The Legends", awayClub: "Legends FC", homeScore: 2, awayScore: 1, status: "completed" },
    ],
  },
  {
    round: "Matchday 3",
    fixtures: [
      { home: "G2X Player", homeClub: "Kano Kings FC", away: "Delta Force", awayClub: "Delta FC", homeScore: 2, awayScore: 1, status: "completed", mine: true },
      { home: "ShadowPlay", homeClub: "Shadow FC", away: "Kano Strikers", awayClub: "Strikers FC", homeScore: 1, awayScore: 1, status: "completed" },
      { home: "Kings United", homeClub: "Kings FC", away: "Goal Hunters", awayClub: "Hunters FC", homeScore: 2, awayScore: 1, status: "completed" },
      { home: "BlueLock FC", homeClub: "BlueLock", away: "The Legends", awayClub: "Legends FC", homeScore: 2, awayScore: 1, status: "completed" },
    ],
  },
  {
    round: "Semi-Finals",
    fixtures: [
      { home: "G2X Player", homeClub: "Kano Kings FC", away: "Goal Hunters", awayClub: "Hunters FC", homeScore: 3, awayScore: 1, status: "completed", mine: true },
      { home: "Kings United", homeClub: "Kings FC", away: "Delta Force", awayClub: "Delta FC", homeScore: 2, awayScore: 2, status: "completed" },
    ],
  },
  {
    round: "Final",
    fixtures: [
      { home: "G2X Player", homeClub: "Kano Kings FC", away: "Kings United", awayClub: "Kings FC", homeScore: 2, awayScore: 1, status: "completed", mine: true },
    ],
  },
];

// Fake profile photos (downloaded locally) so every account shows a clear face.
const AVATARS: Record<string, string> = {
  "G2X Player": "/avatars/13.jpg",
  "Delta Force": "/avatars/33.jpg",
  "Goal Hunters": "/avatars/52.jpg",
  "ShadowPlay": "/avatars/15.jpg",
  "Kano Strikers": "/avatars/8.jpg",
  "Kings United": "/avatars/11.jpg",
  "BlueLock FC": "/avatars/3.jpg",
  "The Legends": "/avatars/68.jpg",
  "Admin G2X": "/avatars/59.jpg",
};
const POOL = ["/avatars/12.jpg", "/avatars/14.jpg", "/avatars/51.jpg", "/avatars/13.jpg", "/avatars/33.jpg"];
export function avatarFor(name: string): string {
  if (AVATARS[name]) return AVATARS[name];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return POOL[h % POOL.length];
}
