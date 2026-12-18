"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { CueWiseLogo } from "./CueWiseLogo";
import { PENDING_DRAFT_STORAGE_KEY } from "./LandingDemo";

interface AuthFormProps {
  mode: "login" | "signup";
  supabaseConfigured: boolean;
}

export function AuthForm({ mode, supabaseConfigured }: AuthFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/app";
  const callbackError = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    callbackError === "oauth_failed"
      ? "Google sign-in could not be completed. Please try again or continue with email."
      : callbackError === "auth_callback_failed"
        ? "Email confirmation link expired or is invalid. Please sign in or try again."
        : null
  );
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const isSignup = mode === "signup";

  const hasPendingDraft = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return Boolean(
          window.sessionStorage.getItem(PENDING_DRAFT_STORAGE_KEY)?.trim()
        );
      } catch {
        return false;
      }
    },
    () => false
  );

  const handleGoogleSignIn = async () => {
    if (!supabaseConfigured) {
      setError(
        "Supabase Auth is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment."
      );
      return;
    }

    setGoogleLoading(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const supabase = createClient();
      const safeTarget =
        nextPath.startsWith("/") &&
        !nextPath.startsWith("//") &&
        nextPath !== "/"
          ? nextPath
          : "/app";

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeTarget)}`,
        },
      });

      if (oauthError) {
        throw oauthError;
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not start Google sign-in. Please try again."
      );
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supabaseConfigured) {
      setError(
        "Supabase Auth is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to your environment."
      );
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Please enter both your email and password.");
      return;
    }

    if (isSignup) {
      if (password.length < 6) {
        setError("Password must be at least 6 characters.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const supabase = createClient();

      if (isSignup) {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=/app`,
          },
        });

        if (signUpError) {
          throw signUpError;
        }

        if (data.session) {
          router.push("/app");
          router.refresh();
          return;
        }

        setSuccessMessage(
          "Account created! Please check your email to confirm your address, then sign in."
        );
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (signInError) {
          throw signInError;
        }

        const safeTarget =
          nextPath.startsWith("/") && nextPath !== "/" ? nextPath : "/app";
        router.push(safeTarget);
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Authentication failed. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-dvh flex flex-col items-center justify-center bg-[#FFFBFB] px-4 py-8 text-[#2A161F]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 mx-auto h-72 max-w-2xl rounded-full bg-gradient-to-b from-rose-100/70 to-transparent blur-3xl"
      />

      <div className="relative w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-100 bg-white/90 px-3 py-1 text-xs font-medium text-[#735562] hover:border-rose-200 hover:text-rose-600 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to home</span>
          </Link>
        </div>

        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="flex justify-center">
            <CueWiseLogo size="lg" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#2A161F]">
            CueWise
          </h1>
          <p className="text-xs sm:text-sm text-[#735562]">
            Read the signals. Protect your peace.
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-3xl border border-rose-100 bg-white p-6 sm:p-7 shadow-lg shadow-rose-100/50 space-y-5">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[#2A161F]">
              {isSignup ? "Create your private space" : "Welcome back"}
            </h2>
            <p className="text-xs leading-relaxed text-[#735562]">
              {isSignup
                ? "Your anonymous profiles, chats, and cue timelines stay strictly isolated to your account."
                : "Sign in to revisit your relationship profiles and behavioral pattern timeline."}
            </p>
          </div>

          {hasPendingDraft && (
            <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50/80 px-3.5 py-2.5 text-xs text-rose-800">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
              <span>
                {isSignup
                  ? "Create a free private account to analyze your moment — your draft is saved."
                  : "Sign in to analyze your saved moment — your draft is ready."}
              </span>
            </div>
          )}

          {!supabaseConfigured && (
            <div className="flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <span>
                Add{" "}
                <code className="font-mono font-semibold">
                  NEXT_PUBLIC_SUPABASE_URL
                </code>{" "}
                and{" "}
                <code className="font-mono font-semibold">
                  NEXT_PUBLIC_SUPABASE_ANON_KEY
                </code>{" "}
                to <code className="font-mono">.env</code> to enable sign-in.
              </span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Google OAuth CTA */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={submitting || googleLoading}
            className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-rose-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#2A161F] shadow-2xs hover:border-rose-300 hover:bg-rose-50/40 disabled:opacity-50 transition-all"
          >
            {googleLoading ? (
              <Loader2 className="h-4 w-4 animate-spin text-rose-500" />
            ) : (
              <svg
                className="h-4 w-4 shrink-0"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
            )}
            <span>
              {googleLoading ? "Connecting to Google..." : "Continue with Google"}
            </span>
          </button>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-rose-100" />
            <span className="mx-3 shrink-0 text-[11px] font-medium text-[#735562]">
              or continue with email
            </span>
            <div className="flex-grow border-t border-rose-100" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-[#2A161F]"
              >
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#735562]/70" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-rose-100 bg-[#FFFBFB] py-2.5 pl-9 pr-3 text-sm text-[#2A161F] placeholder:text-[#735562]/60 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold text-[#2A161F]"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#735562]/70" />
                <input
                  id="password"
                  type="password"
                  autoComplete={isSignup ? "new-password" : "current-password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    isSignup ? "At least 6 characters" : "Enter your password"
                  }
                  className="w-full rounded-xl border border-rose-100 bg-[#FFFBFB] py-2.5 pl-9 pr-3 text-sm text-[#2A161F] placeholder:text-[#735562]/60 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                />
              </div>
            </div>

            {isSignup && (
              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-semibold text-[#2A161F]"
                >
                  Confirm Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#735562]/70" />
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full rounded-xl border border-rose-100 bg-[#FFFBFB] py-2.5 pl-9 pr-3 text-sm text-[#2A161F] placeholder:text-[#735562]/60 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || googleLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-rose-200/80 hover:from-rose-600 hover:to-pink-700 disabled:opacity-50 transition-all"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>
                {submitting
                  ? isSignup
                    ? "Creating account..."
                    : "Signing in..."
                  : isSignup
                    ? "Create Account"
                    : "Sign In"}
              </span>
            </button>
          </form>

          <div className="border-t border-rose-100/80 pt-4 text-center text-xs text-[#735562]">
            {isSignup ? (
              <>
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-rose-600 hover:text-rose-700"
                >
                  Sign in
                </Link>
              </>
            ) : (
              <>
                New to CueWise?{" "}
                <Link
                  href="/signup"
                  className="font-semibold text-rose-600 hover:text-rose-700"
                >
                  Create an account
                </Link>
              </>
            )}
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#735562]">
          <ShieldCheck className="h-3.5 w-3.5 text-rose-500" />
          Private workspace · Reflection tool, not licensed therapy
        </p>
      </div>
    </div>
  );
}
