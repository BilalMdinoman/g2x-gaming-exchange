"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signIn, signUp, type AuthState } from "@/app/auth/actions";
import { Logo } from "@/components/Logo";
import { PasswordInput } from "@/components/PasswordInput";

export function AuthForm({
  mode,
  redirectTo = "/dashboard",
}: {
  mode: "login" | "signup";
  redirectTo?: string;
}) {
  const action = mode === "login" ? signIn : signUp;
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    action,
    null
  );

  const isLogin = mode === "login";

  return (
    <div className="mx-auto w-full max-w-md">
      <div className="mb-6 flex justify-center">
        <Logo withTagline href="/" />
      </div>
      <div className="card p-6 sm:p-8">
        <h1 className="text-2xl font-bold text-navy">
          {isLogin ? "Log in to G2X" : "Create your G2X account"}
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {isLogin
            ? "Log in to buy, sell and track your orders on G2X."
            : "One G2X account lets you both buy and sell."}
        </p>

        {state?.error && (
          <p className="mt-4 rounded-xl bg-danger/5 p-3 text-sm text-danger">
            {state.error}
          </p>
        )}
        {state?.message && (
          <p className="mt-4 rounded-xl bg-success/5 p-3 text-sm text-success">
            {state.message}
          </p>
        )}

        <form action={formAction} className="mt-6 space-y-4">
          <input type="hidden" name="redirect" value={redirectTo} />

          {!isLogin && (
            <div>
              <label className="text-sm font-semibold text-navy">
                Display name
              </label>
              <input
                name="displayName"
                required
                autoComplete="nickname"
                placeholder="How other users see you"
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </div>
          )}

          <div>
            <label className="text-sm font-semibold text-navy">Email</label>
            <input
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="you@example.com"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div>
            <label className="text-sm font-semibold text-navy">Password</label>
            <PasswordInput
              name="password"
              required
              autoComplete={isLogin ? "current-password" : "new-password"}
              placeholder={isLogin ? "Your password" : "At least 6 characters"}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-surface px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
            {isLogin && (
              <div className="mt-1.5 text-right">
                <Link href="/forgot-password" className="text-xs font-semibold text-brand hover:underline">Forgot password?</Link>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={pending}
            className="btn-primary w-full py-2.5 text-sm"
          >
            {pending
              ? "Please wait…"
              : isLogin
                ? "Log in"
                : "Create account"}
          </button>
        </form>
      </div>

      <p className="mt-4 text-center text-sm text-slate-500">
        {isLogin ? (
          <>
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-semibold text-brand hover:text-brand-light">
              Create one
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-brand hover:text-brand-light">
              Log in
            </Link>
          </>
        )}
      </p>
    </div>
  );
}
