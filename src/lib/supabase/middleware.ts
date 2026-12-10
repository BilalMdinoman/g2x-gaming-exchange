import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicEnv } from "@/lib/supabase/env";

// Routes that require a logged-in user. Checked server-side on every request.
const PROTECTED_PREFIXES = ["/dashboard", "/sell", "/admin", "/checkout", "/messages"];

function pathNeedsAuth(path: string): boolean {
  const onCreate = path === "/create-gaming-profile";
  const isProtected = PROTECTED_PREFIXES.some(
    (p) => path === p || path.startsWith(p + "/")
  );
  return isProtected || onCreate;
}

function redirectToLogin(request: NextRequest, path: string) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("redirect", path);
  return NextResponse.redirect(url);
}

export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const needsAuth = pathNeedsAuth(path);

  const env = getSupabasePublicEnv();
  if (!env) {
    // Misconfigured deploy: never hang the edge function on a dead network call.
    if (needsAuth) return redirectToLogin(request, path);
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  let user: { id: string } | null = null;
  try {
    const { data, error } = await supabase.auth.getUser();
    if (error) throw error;
    user = data.user;
  } catch {
    // Drop broken session cookies so a dead Supabase host cannot crash every request.
    const cleared = NextResponse.next({ request });
    request.cookies.getAll().forEach((cookie) => {
      if (cookie.name.startsWith("sb-")) {
        cleared.cookies.set(cookie.name, "", { maxAge: 0, path: "/" });
      }
    });
    if (needsAuth) return redirectToLogin(request, path);
    return cleared;
  }

  const onCreate = path === "/create-gaming-profile";
  const isProtected = PROTECTED_PREFIXES.some(
    (p) => path === p || path.startsWith(p + "/")
  );

  if ((isProtected || onCreate) && !user) {
    return redirectToLogin(request, path);
  }

  if (user && (isProtected || onCreate)) {
    let onboarded = true;
    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("onboarded")
        .eq("id", user.id)
        .maybeSingle();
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