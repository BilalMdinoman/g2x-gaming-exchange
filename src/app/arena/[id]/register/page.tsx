import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getTournamentById, getMyRegistration, getRegistrationCount, effectiveStatus } from "@/lib/tournaments";
import { createClient } from "@/lib/supabase/server";
import { formatNaira } from "@/lib/format";
import { gameLabel } from "@/components/TournamentCard";
import { Icon } from "@/components/Icon";
import { RegisterExperience, type RegisterData } from "@/components/RegisterExperience";

export const dynamic = "force-dynamic";
export const metadata = { title: "Register — G2X Arena" };

function fmt(s: string | null, withTime = false) {
  if (!s) return "TBA";
  const d = new Date(s);
  if (isNaN(d.getTime())) return "TBA";
  const date = d.toLocaleDateString("en-NG", { day: "2-digit", month: "short", year: "numeric" });
  if (!withTime) return date;
  const time = d.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", hour12: true });
  return `${date} · ${time}`;
}

function fmtRange(a: string | null, b: string | null) {
  const da = a ? new Date(a) : null;
  const db = b ? new Date(b) : null;
  if (!da || isNaN(da.getTime())) return "TBA";
  const opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" };
  const start = da.toLocaleDateString("en-NG", opts);
  if (!db || isNaN(db.getTime())) return `${start}, ${da.getFullYear()}`;
  return `${start} – ${db.toLocaleDateString("en-NG", opts)}, ${db.getFullYear()}`;
}

export default async function RegisterPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const { error } = await searchParams;
  const t = await getTournamentById(id);
  if (!t) notFound();
  const slug = t.slug ?? t.id;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  // Must be authenticated to register (spec §5).
  if (!user) redirect(`/login?redirect=/arena/${slug}/register`);

  // Already registered → hub if confirmed, otherwise public tournament page.
  const myReg = await getMyRegistration(t.id);
  if (myReg?.status === "confirmed") redirect(`/arena/${slug}/hub`);
  if (myReg) redirect(`/arena/${slug}`);

  const st = effectiveStatus(t);
  const open = st === "REGISTRATION_OPEN" || st === "REGISTRATION_CLOSING_SOON";
  const isPaid = (t.registration_fee ?? 0) > 0;

  // Pull existing profile + payment settings — never re-ask the player (spec §6/§32).
  const [{ data: profile }, { data: settings }, regCount] = await Promise.all([
    supabase.from("profiles").select("display_name, username, country, state, avatar_url").eq("id", user.id).maybeSingle(),
    supabase.from("platform_settings").select("bank_name, account_name, account_number, payment_instructions").eq("id", 1).maybeSingle(),
    getRegistrationCount(t.id).catch(() => 0),
  ]);

  const game = gameLabel(t.game_slug);
  const regDeadline =
    t.registration_closes_at && Date.parse(t.registration_closes_at) > Date.now()
      ? t.registration_closes_at
      : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
  const location = [t.state, t.country].filter(Boolean).join(", ") || t.region || "Online";

  const data: RegisterData = {
    tournamentId: t.id,
    slug,
    name: t.name,
    game,
    isPaid,
    feeLabel: isPaid ? formatNaira(t.registration_fee) : "Free",
    prizeLabel: t.prize_type === "cash" && t.prize_pool ? formatNaira(t.prize_pool) : t.prize_description || "Trophy & Glory",
    playersRegistered: regCount,
    maxPlayers: t.max_players ?? 20,
    regDeadline,
    regDeadlineLabel: fmt(t.registration_closes_at, true),
    startsLabel: fmt(t.starts_at),
    location,
    dateRange: fmtRange(t.starts_at, t.ends_at),
    bank: {
      name: settings?.bank_name ?? "—",
      accountName: settings?.account_name ?? "—",
      accountNumber: settings?.account_number ?? "—",
      instructions: settings?.payment_instructions ?? null,
    },
    profile: {
      displayName: profile?.display_name ?? profile?.username ?? "G2X Player",
      username: profile?.username ?? "player",
      country: profile?.country ?? "Nigeria",
      state: profile?.state ?? "",
      avatarUrl: profile?.avatar_url ?? null,
      verified: true,
    },
  };

  return (
    <div className="bg-surface min-h-screen">
      {/* breadcrumb */}
      <div className="container-content pt-5 text-xs text-slate-500">
        <Link href="/arena" className="hover:text-white">G2X Arena</Link>
        <span className="mx-1.5">›</span>
        <Link href="/arena" className="hover:text-white">Tournaments</Link>
        <span className="mx-1.5">›</span>
        <Link href={`/arena/${slug}`} className="hover:text-white">{t.name}</Link>
        <span className="mx-1.5">›</span>
        <span className="text-slate-300">Register</span>
      </div>

      {/* hero */}
      <section className="container-content py-4">
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-navy">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={t.banner_url ?? t.poster_url ?? "/brand/g2x-hero.png"} alt="" aria-hidden className="absolute inset-0 h-full w-full object-cover opacity-40" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/55" />
          <div className="relative flex flex-wrap items-center gap-5 p-6 sm:p-8">
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand/40 to-navy font-display text-sm font-bold text-white ring-1 ring-white/15">G2X</span>
            <div className="min-w-0">
              <h1 className="heading-title text-2xl text-white sm:text-3xl">{t.name}</h1>
              <p className="mt-1 font-display text-sm font-semibold uppercase tracking-wide text-brand-light">{game} Tournament</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-300">
                <span className="inline-flex items-center gap-1.5"><Icon name="pin" size={14} /> {location}</span>
                <span className="inline-flex items-center gap-1.5"><Icon name="calendar" size={14} /> {data.dateRange}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="container-content">
          <div className="mb-4 rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-[#f87171]">{error}</div>
        </div>
      )}

      {open ? (
        <RegisterExperience data={data} />
      ) : (
        <div className="container-content pb-14">
          <div className="card mx-auto max-w-md p-8 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 text-slate-400"><Icon name="clock" size={26} /></span>
            <h2 className="mt-4 font-display text-lg font-bold text-white">Registration is closed</h2>
            <p className="mt-1 text-sm text-slate-400">This tournament is not currently accepting registrations.</p>
            <Link href={`/arena/${slug}`} className="btn-primary mt-5 justify-center">Back to Tournament</Link>
          </div>
        </div>
      )}
    </div>
  );
}
