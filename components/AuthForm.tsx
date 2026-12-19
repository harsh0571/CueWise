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
import { GoogleSignInButton } from "./GoogleSignInButton";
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
    <div className="min-h-dvh flex flex-col items-center justify-center bg-[#FAF9F7] px-4 py-8 text-stone-900">
      <div className="w-full max-w-md space-y-6">
        <div className="flex justify-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 hover:text-stone-900 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to home</span>
          </Link>
        </div>

        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <CueWiseLogo size="lg" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Dilwise
          </h1>
          <p className="text-xs sm:text-sm text-stone-500">
            Read the signals. Protect your peace.
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-7 shadow-xs space-y-5">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-stone-900">
              {isSignup ? "Create your private space" : "Welcome back"}
            </h2>
            <p className="text-xs leading-relaxed text-stone-500">
              {isSignup
                ? "Your profiles, chats, and cue timelines stay strictly isolated to your account."
                : "Sign in to revisit your relationship profiles and timeline."}
            </p>
          </div>

          {hasPendingDraft && (
            <div className="flex items-start gap-2 rounded-xl border border-stone-200 bg-[#FAF9F7] px-3.5 py-2.5 text-xs text-stone-700">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              <span>
                {isSignup
                  ? "Create a free private account to analyze your moment — your draft is saved."
                  : "Sign in to analyze your saved moment — your draft is ready."}
              </span>
            </div>
          )}

          {!supabaseConfigured && (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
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
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {successMessage && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* Google Identity Services Sign-In */}
          {supabaseConfigured && <GoogleSignInButton nextPath={nextPath} />}

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-stone-200" />
            <span className="mx-3 shrink-0 text-[11px] font-medium text-stone-400">
              or continue with email
            </span>
            <div className="flex-grow border-t border-stone-200" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-stone-700"
              >
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-stone-700"
              >
                Password
              </label>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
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
                  className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                />
              </div>
            </div>

            {isSignup && (
              <div>
                <label
                  htmlFor="confirm-password"
                  className="block text-xs font-medium text-stone-700"
                >
                  Confirm Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    className="w-full rounded-xl border border-stone-200 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50 transition-colors"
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

          <div className="border-t border-stone-100 pt-4 text-center text-xs text-stone-500">
            {isSignup ? (
              <>
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-semibold text-rose-700 hover:text-rose-800"
                >
                  Sign in
                </Link>
              </>
            ) : (
              <>
                New to Dilwise?{" "}
                <Link
                  href="/signup"
                  className="font-semibold text-rose-700 hover:text-rose-800"
                >
                  Create an account
                </Link>
              </>
            )}
          </div>
        </div>

        <p className="flex items-center justify-center gap-1.5 text-[11px] text-stone-500">
          <ShieldCheck className="h-3.5 w-3.5 text-rose-700" />
          Private workspace · Reflection tool, not licensed therapy
        </p>
      </div>
    </div>
  );
}
