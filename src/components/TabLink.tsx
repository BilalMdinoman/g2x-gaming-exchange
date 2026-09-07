import Link from "next/link";

// G2X's dedicated highlight treatment (reused from the Navbar): the active /
// hovered item turns electric-blue AND grows a blue underline beneath the text.
// Use this everywhere we have tabs or in-row navigation so highlighting is
// consistent across the whole platform — never a plain colour change.
export function TabLink({
  href,
  active,
  children,
  className = "",
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={`relative py-2 text-sm font-semibold transition-colors after:absolute after:-bottom-0.5 after:left-0 after:h-0.5 after:rounded-full after:bg-brand-light after:transition-all after:duration-200 ${
        active
          ? "text-brand-light after:w-full"
          : "text-white/70 hover:text-brand-light after:w-0 hover:after:w-full"
      } ${className}`}
    >
      {children}
    </Link>
  );
}
