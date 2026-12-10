import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

// Only run auth/onboarding checks where they matter. Running Supabase on every
// page hit (including the marketing homepage) caused Netlify edge timeouts.
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/sell/:path*",
    "/admin/:path*",
    "/checkout/:path*",
    "/messages/:path*",
    "/create-gaming-profile",
  ],
};