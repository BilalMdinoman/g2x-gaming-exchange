// =====================================================================
// G2X — data-driven tournament FORMAT + game-specific match SETTINGS.
//
// The tournament engine is game-agnostic. Which competitive structures a
// game supports, and which match settings each structure exposes, live
// here as plain data. Adding a new game later = add a `games` table row
// + (optionally) an entry in GAME_FORMATS / formatFields. The tournament
// system itself never changes.
//
// Chosen values are stored in tournaments.settings (jsonb) under their
// `key`, e.g. settings.match_duration, settings.kill_points.
// =====================================================================

export type FieldType = "number" | "select" | "toggle" | "text";

export type SettingField = {
  key: string; // stored under settings.<key>
  label: string;
  type: FieldType;
  options?: { value: string; label: string }[];
  default?: string | number | boolean;
  help?: string;
  min?: number;
  max?: number;
};

export type FormatDef = {
  value: string; // matches tournaments.format
  label: string;
  kind: "bracket" | "table" | "points";
  blurb: string;
};

// Every competitive structure G2X supports (no community/friendly filler).
export const FORMATS: Record<string, FormatDef> = {
  single_elim: { value: "single_elim", label: "Knockout", kind: "bracket", blurb: "Single-elimination bracket." },
  league: { value: "league", label: "League", kind: "table", blurb: "Everyone plays, ranked on points." },
  group_knockout: {
    value: "group_knockout",
    label: "Groups + Knockout",
    kind: "bracket",
    blurb: "Group stage feeding a knockout bracket.",
  },
  swiss: { value: "swiss", label: "Swiss", kind: "table", blurb: "Fixed rounds, matched by record." },
  battle_royale: {
    value: "battle_royale",
    label: "Battle Royale",
    kind: "points",
    blurb: "Placement + kill points across matches.",
  },
};

export function formatLabel(value: string | null | undefined): string {
  if (!value) return "Tournament";
  return FORMATS[value]?.label ?? value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// Which formats each game supports. Unknown games fall back to the
// standard football-style set.
const GAME_FORMATS: Record<string, string[]> = {
  efootball: ["single_elim", "league", "group_knockout", "swiss"],
  eafc: ["single_elim", "league", "group_knockout", "swiss"],
  pubg: ["battle_royale"],
  freefire: ["battle_royale"],
  codm: ["battle_royale", "single_elim"],
};
const DEFAULT_FORMATS = ["single_elim", "league", "group_knockout", "swiss"];

export function gameFormats(slug: string | null | undefined): FormatDef[] {
  const keys = (slug && GAME_FORMATS[slug]) || DEFAULT_FORMATS;
  return keys.map((k) => FORMATS[k]).filter(Boolean);
}

// The game + format specific match settings (spec §6 / §18). Only the
// fields relevant to the current game + format are ever shown.
export function formatFields(game: string | null | undefined, format: string): SettingField[] {
  // ---- Battle royale (PUBG / Free Fire style): placement + kills ----
  if (format === "battle_royale") {
    return [
      {
        key: "number_of_matches",
        label: "Number of matches",
        type: "number",
        default: 6,
        min: 1,
        help: "How many matches make up the tournament.",
      },
      { key: "kill_points", label: "Points per kill", type: "number", default: 1, min: 0 },
      {
        key: "placement_scoring",
        label: "Placement scoring",
        type: "select",
        default: "standard",
        options: [
          { value: "standard", label: "Standard (1st 10, 2nd 6, 3rd 5…)" },
          { value: "simple", label: "Simple (1st 15, 2nd 12, 3rd 10…)" },
          { value: "custom", label: "Custom (describe in Rules)" },
        ],
        help: "How each match's placement is scored.",
      },
      { key: "match_map", label: "Map(s)", type: "text", help: "e.g. Erangel, Miramar, Bermuda" },
    ];
  }

  // ---- Football style (eFootball / EA FC) ----
  const isFootball = game === "efootball" || game === "eafc";
  if (isFootball) {
    const fields: SettingField[] = [
      {
        key: "match_duration",
        label: "Match duration (minutes)",
        type: "number",
        default: 10,
        min: 4,
        max: 90,
        help: "In-game half-length setting all players must use.",
      },
    ];
    if (format === "single_elim" || format === "group_knockout") {
      fields.push(
        {
          key: "legs",
          label: "Legs per tie",
          type: "select",
          default: "1",
          options: [
            { value: "1", label: "Single leg" },
            { value: "2", label: "Two legs (home & away)" },
          ],
        },
        { key: "extra_time", label: "Extra time if drawn", type: "toggle", default: true },
        { key: "penalties", label: "Penalty shootout if still level", type: "toggle", default: true },
      );
    }
    if (format === "league") {
      fields.push({ key: "double_round", label: "Double round (home & away)", type: "toggle", default: false });
    }
    fields.push({
      key: "squad_restrictions",
      label: "Squad restrictions",
      type: "text",
      help: "e.g. Max team overall 3000, no Epic players. Leave blank for none.",
    });
    return fields;
  }

  // ---- Generic fallback for any other game ----
  return [
    {
      key: "match_notes",
      label: "Match rules / settings",
      type: "text",
      help: "Key match settings players must follow.",
    },
  ];
}
