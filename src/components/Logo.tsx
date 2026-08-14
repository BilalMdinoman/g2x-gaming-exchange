import Link from "next/link";

/**
 * G2X brand logo, reusable + easy to replace later.
 *
 * - variant "wordmark" (default): a crisp styled "G2X" lockup, ideal for the
 *   navbar/footer. Optionally shows the "The Gaming Exchange" caption.
 * - variant "image": renders the supplied logo asset from /public/brand.
 *
 * When the final logo artwork arrives, just drop it at
 * /public/brand/g2x-logo.png (or swap this component's markup), nothing else
 * in the app needs to change.
 */
export function Logo({
  variant = "wordmark",
  withTagline = false,
  href = "/",
  className = "",
  onClick,
}: {
  variant?: "wordmark" | "image";
  withTagline?: boolean;
  href?: string | null;
  className?: string;
  onClick?: () => void;
}) {
  const inner =
    variant === "image" ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src="/brand/g2x-logo.png"
        alt="G2X The Gaming Exchange"
        className="h-10 w-auto"
      />
    ) : (
      <span className="flex flex-col leading-none">
        <span
          className="bg-gradient-to-b from-white via-slate-200 to-slate-400 bg-clip-text text-2xl font-extrabold italic tracking-tight text-transparent"
          style={{ WebkitTextStroke: "0.5px rgba(37,99,235,0.35)" }}
        >
          G2<span className="text-brand-light not-italic">X</span>
        </span>
        {withTagline && (
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            The Gaming Exchange
          </span>
        )}
      </span>
    );

  if (href === null) {
    return <span className={`inline-flex items-center ${className}`}>{inner}</span>;
  }

  return (
    <Link href={href} onClick={onClick} className={`inline-flex items-center ${className}`}>
      {inner}
    </Link>
  );
}
