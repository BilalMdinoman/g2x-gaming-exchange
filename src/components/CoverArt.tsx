import { getGame } from "@/lib/data";

// Self-contained cover art, renders instantly, no external images / no internet.
// Deterministic gradient + watermark per game & seed, so cards look varied but consistent.

const THEMES: Record<string, string[][]> = {
  efootball: [
    ["#0B1220", "#14356b", "#2563EB"],
    ["#0B1220", "#0f2f4a", "#3B82F6"],
    ["#0B1220", "#123a2f", "#16A34A"],
  ],
  pubg: [
    ["#0B1220", "#3a2a10", "#F59E0B"],
    ["#0B1220", "#2a1c3f", "#6d5bd0"],
    ["#0B1220", "#0f2f4a", "#2563EB"],
  ],
  default: [["#0B1220", "#182338", "#2563EB"]],
};

function hash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function CoverArt({
  gameSlug,
  seed,
  label,
  className = "",
}: {
  gameSlug: string;
  seed: string;
  label?: boolean;
  className?: string;
}) {
  const game = getGame(gameSlug);
  const themes = THEMES[gameSlug] ?? THEMES.default;
  const [c1, c2, c3] = themes[hash(seed) % themes.length];
  const angle = 120 + (hash(seed + "a") % 90);

  return (
    <div
      className={`relative flex h-full w-full items-center justify-center overflow-hidden ${className}`}
      style={{
        background: `linear-gradient(${angle}deg, ${c1} 0%, ${c2} 55%, ${c3} 130%)`,
      }}
    >
      {/* subtle grid pattern */}
      <div
        aria-hidden
        className="absolute inset-0 opacity-[0.12]"
        style={{
          backgroundImage:
            "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
          backgroundSize: "26px 26px",
        }}
      />
      {/* glow */}
      <div
        aria-hidden
        className="absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-40 blur-3xl"
        style={{ background: c3 }}
      />
      {/* watermark icon */}
      <span className="relative select-none text-6xl drop-shadow-lg sm:text-7xl">
        {(game?.name ?? gameSlug).charAt(0)}
      </span>
      {label && (
        <span className="absolute bottom-3 left-3 rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur">
          {game?.name}
        </span>
      )}
    </div>
  );
}
