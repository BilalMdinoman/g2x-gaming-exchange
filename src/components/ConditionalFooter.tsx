"use client";

import { usePathname } from "next/navigation";
import { Footer } from "@/components/Footer";

// The marketing footer belongs on the public/browse pages, not on the
// logged-in app experience (messages, community feed, dashboard, admin, etc.).
const HIDE_PREFIXES = [
  "/dashboard",
  "/messages",
  "/admin",
  "/community",
  "/checkout",
  "/create-gaming-profile",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
];

export function ConditionalFooter() {
  const pathname = usePathname() || "/";
  const hide = HIDE_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
  if (hide) return null;
  return <Footer />;
}
