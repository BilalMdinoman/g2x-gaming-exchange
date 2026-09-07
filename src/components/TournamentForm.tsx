"use client";

import { useState } from "react";
import type { TournamentRow, GameOption } from "@/lib/tournaments";
import { gameFormats, formatFields, type SettingField } from "@/lib/gameConfig";
import { PhotoUpload } from "@/components/PhotoUpload";
import { Icon } from "@/components/Icon";

// =====================================================================
// G2X — Create / Edit Tournament form.
// Admin-only, dynamic: the Format settings + Location + Entry sections
// adapt to the chosen game / format / location / registration type.
// Submits to server actions (Save Draft · Preview · Publish) via
// per-button formAction. Only the fields relevant to the current
// selection are rendered, so only they are submitted.
// =====================================================================

const INPUT =
  "w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";
const LABEL = "mb-1.5 block text-sm font-medium text-navy";
const HELP = "mt-1 text-xs text-slate-500";

const PRIZE_TYPES = [
  ["cash", "Cash prize"],
  ["trophy", "Physical trophy"],
  ["multiple", "Cash + Trophy"],
  ["medal", "Medal"],
  ["gift", "Gift"],
  ["sponsor", "Sponsor prize"],
  ["custom", "Other"],
];
const VISIBILITY = [
  ["public", "Public — listed everywhere"],
  ["unlisted", "Unlisted — only with the link"],
  ["private", "Private — hidden"],
];

function dtLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function Section({
  title,
  desc,
  children,
}: {
  title: string;
  desc?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="card p-6">
      <h2 className="font-display text-lg text-navy">{title}</h2>
      {desc && <p className="mt-0.5 mb-4 text-sm text-slate-500">{desc}</p>}
      {!desc && <div className="mb-4" />}
      {children}
    </section>
  );
}

function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className={LABEL}>{label}</label>
      {children}
      {help && <p className={HELP}>{help}</p>}
    </div>
  );
}

// One dynamic game/format setting field → an input named settings_<key>.
function SettingInput({ field, value }: { field: SettingField; value: unknown }) {
  const name = `settings_${field.key}`;
  if (field.type === "toggle") {
    const checked = value === undefined || value === null ? Boolean(field.default) : Boolean(value);
    return (
      <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm text-navy">
        <input type="checkbox" name={name} defaultChecked={checked} className="h-4 w-4" />
        {field.label}
      </label>
    );
  }
  if (field.type === "select") {
    const dv = value != null ? String(value) : String(field.default ?? "");
    return (
      <Field label={field.label} help={field.help}>
        <select name={name} defaultValue={dv} className={INPUT}>
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
    );
  }
  const dv = value != null ? String(value) : field.default != null ? String(field.default) : "";
  return (
    <Field label={field.label} help={field.help}>
      <input
        type={field.type === "number" ? "number" : "text"}
        name={name}
        defaultValue={dv}
        min={field.min}
        max={field.max}
        className={INPUT}
      />
    </Field>
  );
}

export function TournamentForm({
  saveAction,
  previewAction,
  publishAction,
  defaults,
  games,
  admins,
  isSuper,
}: {
  saveAction: (formData: FormData) => void | Promise<void>;
  previewAction: (formData: FormData) => void | Promise<void>;
  publishAction: (formData: FormData) => void | Promise<void>;
  defaults?: TournamentRow | null;
  games: GameOption[];
  admins?: { id: string; display_name: string | null; username: string | null }[];
  isSuper?: boolean;
}) {
  const d = defaults;
  const settings = (d?.settings ?? {}) as Record<string, unknown>;
  const prizes = d?.prizes ?? [];
  const prizeAt = (pos: number) => prizes.find((p) => p.position === pos);

  const firstGame = d?.game_slug ?? games[0]?.slug ?? "";
  const [game, setGame] = useState(firstGame);
  const formats = gameFormats(game);
  const [format, setFormat] = useState(
    d?.format && formats.some((f) => f.value === d.format) ? d.format : formats[0]?.value ?? "league"
  );
  const [locationType, setLocationType] = useState(d?.location_type ?? "online");
  const [regType, setRegType] = useState(d ? ((d.registration_fee ?? 0) > 0 ? "paid" : "free") : "free");
  const [prizeType, setPrizeType] = useState(d?.prize_type ?? "cash");

  // When the game changes, keep a valid format for that game.
  function onGameChange(slug: string) {
    setGame(slug);
    const next = gameFormats(slug);
    if (!next.some((f) => f.value === format)) setFormat(next[0]?.value ?? "league");
  }

  const fields = formatFields(game, format);
  const showDistribution = prizeType === "cash" || prizeType === "multiple";
  const isDraft = !d || d.status === "DRAFT";
  const saveLabel = isDraft ? "Save Draft" : "Save Changes";

  return (
    <form className="space-y-6 pb-28">
      {d && <input type="hidden" name="id" value={d.id} />}

      {/* 1 — BASICS */}
      <Section title="Basics" desc="The essentials players see first.">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label="Tournament name">
              <input name="name" required defaultValue={d?.name ?? ""} placeholder="e.g. G2X Kano Cup" className={INPUT} />
            </Field>
          </div>
          <Field label="Game">
            <select name="game_slug" value={game} onChange={(e) => onGameChange(e.target.value)} className={INPUT}>
              {games.length === 0 && <option value="">No games available</option>}
              {games.map((g) => (
                <option key={g.slug} value={g.slug}>
                  {g.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tournament format" help={formats.find((f) => f.value === format)?.blurb}>
            <select name="format" value={format} onChange={(e) => setFormat(e.target.value)} className={INPUT}>
              {formats.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description">
              <textarea
                name="description"
                rows={4}
                defaultValue={d?.description ?? ""}
                placeholder="What this tournament is about."
                className={INPUT}
              />
            </Field>
          </div>
          <Field label="Poster photo" help="Shown on cards. Recommended 1200 x 900 (4:3).">
            <PhotoUpload name="poster_url" defaultUrl={d?.poster_url} label="Upload poster" aspect="aspect-[4/3]" />
          </Field>
          <Field label="Banner photo" help="Wide header image. Recommended 1600 x 900 (16:9).">
            <PhotoUpload name="banner_url" defaultUrl={d?.banner_url} label="Upload banner" aspect="aspect-[16/9]" />
          </Field>
        </div>
      </Section>

      {/* 2 — PARTICIPANTS */}
      <Section title="Participants" desc="Capacity and the concurrent-participation rule.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Minimum participants">
            <input type="number" name="min_players" min={2} defaultValue={d?.min_players ?? 2} className={INPUT} />
          </Field>
          <Field label="Maximum participants">
            <input type="number" name="max_players" min={2} defaultValue={d?.max_players ?? 32} className={INPUT} />
          </Field>
          <div className="sm:col-span-2">
            <Field
              label="Allow players already registered in another active tournament?"
              help="Enforced server-side at registration. Default No keeps players focused on one active tournament."
            >
              <div className="flex gap-3">
                {[
                  ["no", "No"],
                  ["yes", "Yes"],
                ].map(([v, l]) => (
                  <label
                    key={v}
                    className={`flex-1 cursor-pointer rounded-xl border px-4 py-3 text-center text-sm font-medium ${
                      (d?.allow_simultaneous ? "yes" : "no") === v
                        ? "border-brand bg-brand/10 text-brand-light"
                        : "border-slate-200 text-navy"
                    }`}
                  >
                    <input
                      type="radio"
                      name="allow_simultaneous"
                      value={v}
                      defaultChecked={(d?.allow_simultaneous ? "yes" : "no") === v}
                      className="sr-only"
                    />
                    {l}
                  </label>
                ))}
              </div>
            </Field>
          </div>
        </div>
      </Section>

      {/* 3 — FORMAT SETTINGS (dynamic) */}
      <Section
        title="Format settings"
        desc={`Match rules for ${games.find((g) => g.slug === game)?.name ?? "this game"} · ${
          formats.find((f) => f.value === format)?.label ?? "format"
        }.`}
      >
        {fields.length === 0 ? (
          <p className="text-sm text-slate-500">No extra settings for this format.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {fields.map((f) => (
              <div key={`${game}:${format}:${f.key}`} className={f.type === "toggle" ? "flex items-end" : ""}>
                <SettingInput field={f} value={settings[f.key]} />
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* 4 — LOCATION */}
      <Section title="Location" desc="Where the tournament is played.">
        <Field label="Location type">
          <div className="grid grid-cols-3 gap-3">
            {[
              ["online", "Online"],
              ["offline", "Offline"],
              ["hybrid", "Hybrid"],
            ].map(([v, l]) => (
              <label
                key={v}
                className={`cursor-pointer rounded-xl border px-4 py-3 text-center text-sm font-medium ${
                  locationType === v ? "border-brand bg-brand/10 text-brand-light" : "border-slate-200 text-navy"
                }`}
              >
                <input
                  type="radio"
                  name="location_type"
                  value={v}
                  checked={locationType === v}
                  onChange={(e) => setLocationType(e.target.value)}
                  className="sr-only"
                />
                {l}
              </label>
            ))}
          </div>
        </Field>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {(locationType === "online" || locationType === "hybrid") && (
            <>
              <Field label="Region">
                <input name="region" defaultValue={d?.region ?? ""} placeholder="e.g. West Africa" className={INPUT} />
              </Field>
              <Field label="Server region">
                <input
                  name="server_region"
                  defaultValue={d?.server_region ?? ""}
                  placeholder="e.g. Europe, Asia"
                  className={INPUT}
                />
              </Field>
            </>
          )}
          {(locationType === "offline" || locationType === "hybrid") && (
            <>
              <Field label="Country">
                <input name="country" defaultValue={d?.country ?? "Nigeria"} className={INPUT} />
              </Field>
              <Field label="State">
                <input name="state" defaultValue={d?.state ?? ""} placeholder="e.g. Kano" className={INPUT} />
              </Field>
              <Field label="City">
                <input name="city" defaultValue={d?.city ?? ""} placeholder="e.g. Kano" className={INPUT} />
              </Field>
              <Field label="Venue">
                <input name="venue" defaultValue={d?.venue ?? ""} placeholder="e.g. G2X Arena, Zoo Road" className={INPUT} />
              </Field>
            </>
          )}
        </div>
      </Section>

      {/* 5 — SCHEDULE */}
      <Section title="Schedule" desc="Times use your local timezone (Africa/Lagos).">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Registration opens">
            <input type="datetime-local" name="registration_opens_at" defaultValue={dtLocal(d?.registration_opens_at)} className={INPUT} />
          </Field>
          <Field label="Registration closes">
            <input type="datetime-local" name="registration_closes_at" defaultValue={dtLocal(d?.registration_closes_at)} className={INPUT} />
          </Field>
          <Field label="Tournament starts">
            <input type="datetime-local" name="starts_at" defaultValue={dtLocal(d?.starts_at)} className={INPUT} />
          </Field>
          <Field label="Tournament ends">
            <input type="datetime-local" name="ends_at" defaultValue={dtLocal(d?.ends_at)} className={INPUT} />
          </Field>
        </div>
      </Section>

      {/* 6 — ENTRY & PRIZES */}
      <Section title="Entry & prizes" desc="Free or paid entry, and what winners get.">
        <Field label="Registration">
          <div className="grid grid-cols-2 gap-3">
            {[
              ["free", "Free"],
              ["paid", "Paid"],
            ].map(([v, l]) => (
              <label
                key={v}
                className={`cursor-pointer rounded-xl border px-4 py-3 text-center text-sm font-medium ${
                  regType === v ? "border-brand bg-brand/10 text-brand-light" : "border-slate-200 text-navy"
                }`}
              >
                <input
                  type="radio"
                  name="registration_type"
                  value={v}
                  checked={regType === v}
                  onChange={(e) => setRegType(e.target.value)}
                  className="sr-only"
                />
                {l}
              </label>
            ))}
          </div>
        </Field>

        {regType === "paid" && (
          <div className="mt-4">
            <Field label="Entry fee (₦)" help="Uses the existing G2X payment flow: players pay by transfer and upload a receipt; you confirm it.">
              <input type="number" name="registration_fee" min={0} defaultValue={d?.registration_fee ?? 0} className={INPUT} />
            </Field>
          </div>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Field label="Prize type">
            <select name="prize_type" value={prizeType} onChange={(e) => setPrizeType(e.target.value)} className={INPUT}>
              {PRIZE_TYPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Total prize pool (₦, optional)">
            <input type="number" name="prize_pool" min={0} defaultValue={d?.prize_pool ?? ""} className={INPUT} />
          </Field>
        </div>

        {showDistribution && (
          <div className="mt-4">
            <p className={LABEL}>Prize distribution (optional)</p>
            <div className="space-y-2.5">
              {[1, 2, 3].map((pos) => {
                const row = prizeAt(pos);
                return (
                  <div key={pos} className="grid grid-cols-[auto_1fr_1.4fr] items-center gap-3">
                    <span className="w-14 text-sm font-semibold text-slate-400">
                      {pos === 1 ? "1st" : pos === 2 ? "2nd" : "3rd"}
                    </span>
                    <input
                      type="number"
                      name={`prize_pos_${pos}_amount`}
                      min={0}
                      defaultValue={row?.amount ?? ""}
                      placeholder="₦ Amount"
                      className={INPUT}
                    />
                    <input
                      name={`prize_pos_${pos}_label`}
                      defaultValue={row?.label ?? ""}
                      placeholder="Label (optional)"
                      className={INPUT}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="mt-4">
          <Field label="Prize description">
            <input name="prize_description" defaultValue={d?.prize_description ?? ""} placeholder="e.g. Trophy + ₦100,000 + medals" className={INPUT} />
          </Field>
        </div>
      </Section>

      {/* 7 — RULES & ELIGIBILITY */}
      <Section title="Rules & eligibility" desc="Shown clearly on the public tournament page.">
        <div className="space-y-4">
          <Field label="Rules">
            <textarea name="rules" rows={4} defaultValue={d?.rules ?? ""} placeholder="Simple, readable rules players must follow." className={INPUT} />
          </Field>
          <Field label="Eligibility">
            <textarea name="eligibility" rows={2} defaultValue={d?.eligibility ?? ""} placeholder="e.g. Open to all Nigerian players 16+." className={INPUT} />
          </Field>
          <Field label="Contact / support info">
            <input name="contact_info" defaultValue={d?.contact_info ?? ""} placeholder="e.g. WhatsApp 0800 000 0000" className={INPUT} />
          </Field>
        </div>
      </Section>

      {/* 8 — TOURNAMENT FEATURES */}
      <Section title="Tournament features">
        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm text-navy">
          <input
            type="checkbox"
            name="chat_enabled"
            defaultChecked={settings.chat_enabled === undefined ? true : Boolean(settings.chat_enabled)}
            className="h-4 w-4"
          />
          Tournament chat enabled
        </label>
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-brand/20 bg-brand/5 px-4 py-3 text-sm text-slate-300">
          <Icon name="shield" size={16} className="mt-0.5 shrink-0 text-brand-light" />
          <span>Result proof is required for every submitted match result. This is a platform rule and always on.</span>
        </div>
      </Section>

      {/* 9 — ASSIGNED ADMIN (super only) */}
      {isSuper && (
        <Section title="Assigned admin" desc="Who manages this tournament. They get access to this tournament only.">
          <Field label="Assigned admin">
            <select name="assigned_admin_id" defaultValue={d?.assigned_admin_id ?? ""} className={`${INPUT} sm:max-w-md`}>
              <option value="">Me (Super Admin)</option>
              {admins?.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.display_name ?? a.username ?? a.id.slice(0, 8)}
                </option>
              ))}
            </select>
          </Field>
        </Section>
      )}

      {/* 10 — PUBLISHING */}
      <Section title="Publishing" desc="Controls visibility once published.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Visibility">
            <select name="visibility" defaultValue={d?.visibility ?? "public"} className={INPUT}>
              {VISIBILITY.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-end">
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm text-navy">
              <input type="checkbox" name="featured" defaultChecked={d?.featured ?? false} className="h-4 w-4" /> Feature on homepage
            </label>
          </div>
        </div>
      </Section>

      {/* Sticky action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-navy/90 backdrop-blur">
        <div className="container-content flex flex-wrap items-center justify-end gap-3 py-3">
          <button type="submit" formAction={saveAction} className="btn-secondary">
            <Icon name="check" size={16} /> {saveLabel}
          </button>
          <button type="submit" formAction={previewAction} className="btn-secondary">
            <Icon name="search" size={16} /> Preview
          </button>
          <button type="submit" formAction={publishAction} className="btn-primary">
            <Icon name="trophy" size={16} /> Publish Tournament
          </button>
        </div>
      </div>
    </form>
  );
}
