import Link from "next/link";
import { Icon } from "@/components/Icon";
import { formatNaira } from "@/lib/format";
import {
  effectiveStatus,
  STATUS_LABEL,
  type TournamentRow,
  type EffectiveStatus,
} from "@/lib/tournaments";

// Status → G2X badge style (reuses the approved badge system).
export function statusBadgeClass(s: EffectiveStatus): string {
  switch (s) {
    case "LIVE":
      return "badge-success";
    case "REGISTRATION_OPEN":
      return "badge-success";
    case "REGISTRATION_CLOSING_SOON":
      return "badge-pending";
    case "COMPLETED":
      return "badge-muted";
    case "CANCELLED":
      return "badge-muted";
    default:
      return "badge-brand";
  }
}

const GAME_LABEL: Record<string, string> = {
  efootball: "eFootball",
  pubg: "PUBG",
  eafc: "EA FC",
  codm: "Call of Duty Mobile",
  freefire: "Free Fire",
};

export function gameLabel(slug: string | null): string {
  if (!slug) return "Multi-game";
  return GAME_LABEL[slug] ?? slug.charAt(0).toUpperCase() + slug.slice(1);
}

export function TournamentCard({ t }: { t: TournamentRow }) {
  const st = effectiveStatus(t);
  const location = [t.state, t.country].filter(Boolean).join(", ") || t.region || null;
  const prize =
    t.prize_type === "cash" && t.prize_pool
      ? formatNaira(t.prize_pool)
      : t.prize_description || (t.prize_type ? t.prize_type.replace(/_/g, " ") : null);

  return (
    <Link
      href={`/arena/${t.slug ?? t.id}`}
      className="card group flex h-full flex-col overflow-hidden transition hover:shadow-card-hover"
    >
      {/* Poster / banner */}
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-navy">
        {t.poster_url || t.banner_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={t.poster_url ?? t.banner_url ?? ""}
            alt=""
            className="h-full w-full object-cover transition group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid-lines flex h-full w-full items-center justify-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand/15 text-brand-light">
              <Icon name="trophy" size={26} />
            </span>
          </div>
        )}
        <div className="absolute left-3 top-3 flex items-center gap-2">
          <span className={statusBadgeClass(st)}>
            {st === "LIVE" && <span className="mr-1 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-current" />}
            {STATUS_LABEL[st]}
          </span>
        </div>
        <span className="absolute right-3 top-3 badge bg-black/50 text-white backdrop-blur">
          {gameLabel(t.game_slug)}
        </span>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-bold text-white group-hover:text-brand-light">{t.name}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
          {location && (
            <span className="flex items-center gap-1">
              <Icon name="pin" size={13} className="text-brand-light" /> {location}
            </span>
          )}
          {t.starts_at && (
            <span className="flex items-center gap-1">
              <Icon name="calendar" size={13} className="text-brand-light" />
              {new Date(t.starts_at).toLocaleDateString("en-NG", { day: "numeric", month: "short" })}
            </span>
          )}
        </div>

        <div className="mt-auto flex items-end justify-between pt-4">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Prize</p>
            <p className="font-bold text-brand-light">{prize ?? "—"}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] uppercase tracking-wide text-slate-500">Entry</p>
            <p className="font-semibold text-white">
              {t.registration_fee > 0 ? formatNaira(t.registration_fee) : "Free"}
            </p>
          </div>
        </div>
      </div>
    </Link>
  );
}
