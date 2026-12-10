"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; message?: string } | null;

export async function signIn(
  _prev: AuthState,
  formData: FormData
): Promise<AuthState> {
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  const redirectTo = String(formData.get("redirect") || "/dashboard");

  if (!email || !password) {
    return { error: "Please enter your email and password." };
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      return { error: humanError(error.message) };
    }
  } catch {
    return {
      error:
        "G2X could not reach the login service. If this keeps happening, the Supabase project may be paused or misconfigured.",
    };
  }

  revalidatePath("/", "layout");
  redirect(redirectTo);
}

export async function signUp(
  _prev: AuthState,
  formData: FormData
): Promise<AuthState> {
  const displayName = String(formData.get("displayName") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  if (!displayName || !email || !password) {
    return { error: "Please fill in all fields." };
  }
  if (password.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  let session: { user: { id: string } } | null = null;
  try {
    const supabase = await createClient();
    const result = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    session = result.data.session;
    if (result.error) {
      return { error: humanError(result.error.message) };
    }
  } catch {
    return {
      error:
        "G2X could not reach the account service. If this keeps happening, the Supabase project may be paused or misconfigured.",
    };
  }

  // If email confirmation is OFF, a session exists now → go to dashboard.
  if (session) {
    revalidatePath("/", "layout");
    redirect("/dashboard");
  }

  // Otherwise the user must confirm their email first.
  return {
    message:
      "Account created! Check your email to confirm your address, then log in.",
  };
}

export async function signOut() {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Still send the user home if Supabase is unreachable.
  }
  revalidatePath("/", "layout");
  redirect("/");
}

// Turn Supabase's technical messages into friendly ones.
function humanError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials"))
    return "Incorrect email or password. Please try again.";
  if (m.includes("already registered") || m.includes("already been registered"))
    return "An account with this email already exists. Try logging in.";
  if (m.includes("email not confirmed"))
    return "Please confirm your email address before logging in.";
  return "Something went wrong. Please try again.";
}
