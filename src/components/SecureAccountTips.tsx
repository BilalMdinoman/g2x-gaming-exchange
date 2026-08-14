import { Icon } from "@/components/Icon";

// Shown to the buyer once they have access to the purchased account.
export function SecureAccountTips() {
  const tips = [
    "Change the account password to a new one only you know.",
    "Update the email / login and recovery information to your own.",
    "Enable any available security protections on the account.",
    "Keep your G2X order open until you have fully secured the account.",
  ];
  return (
    <div className="rounded-xl border border-brand/25 bg-brand/5 p-4">
      <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-light">
        <Icon name="shield" size={16} /> Secure your new account
      </p>
      <p className="mt-1 text-xs text-slate-500">
        As soon as you can access the account, make it yours:
      </p>
      <ul className="mt-2 space-y-1.5">
        {tips.map((t) => (
          <li key={t} className="flex items-start gap-2 text-xs text-slate-400">
            <Icon name="check" size={13} className="mt-0.5 shrink-0 text-success" />
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
