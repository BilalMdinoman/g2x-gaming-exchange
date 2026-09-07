import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Routes that require a logged-in user. Checked server-side on every request.
const PROTECTED_PREFIXES = ["/dashboard", "/sell", "/admin", "/checkout", "/messages"];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // IMPORTANT: do not run code between createServerClient and getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  // Match a prefix exactly or followed by "/" so "/seller" isn't caught by "/sell".
  const isProtected = PROTECTED_PREFIXES.some(
    (p) => path === p || path.startsWith(p + "/")
  );
  const onCreate = path === "/create-gaming-profile";

  // Login required for protected routes + the onboarding page.
  if ((isProtected || onCreate) && !user) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("redirect", path);
    return NextResponse.redirect(url);
  }

  // Mandatory onboarding: a signed-in user who hasn't completed their Gaming
  // Profile cannot reach the dashboard — send them to /create-gaming-profile.
  // Decided here (before the page renders) so the dashboard never flashes.
  if (user && (isProtected || onCreate)) {
    let onboarded = true; // fail-open (e.g. before migration 0029 is applied)
    try {
      const { data, error } = await supabase.from("profiles").select("onboarded").eq("id", user.id).maybeSingle();
      if (!error && data) onboarded = (data as { onboarded?: boolean }).onboarded !== false;
    } catch {
      onboarded = true;
    }

    if (!onboarded && !onCreate) {
      const url = request.nextUrl.clone();
      url.pathname = "/create-gaming-profile";
      url.search = "";
      return NextResponse.redirect(url);
    }
    if (onboarded && onCreate) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
