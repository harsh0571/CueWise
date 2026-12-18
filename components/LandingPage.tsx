import Link from "next/link";
import {
  ArrowRight,
  CalendarRange,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { CueWiseLogo } from "./CueWiseLogo";
import { LandingDemo } from "./LandingDemo";
import { PrivacyModalTrigger } from "./PrivacyModal";

export function LandingPage() {
  return (
    <div className="min-h-dvh flex flex-col bg-[#FFFBFB] text-[#2A161F]">
      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-rose-100/90 bg-[#FFFBFB]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 py-3.5">
          <Link href="/" className="flex items-center gap-2.5 group">
            <CueWiseLogo size="md" />
            <span className="text-lg font-bold tracking-tight text-[#2A161F]">
              Dilwise
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#735562]"
          >
            <a
              href="#how-it-works"
              className="hover:text-rose-600 transition-colors"
            >
              How it works
            </a>
            <Link
              href="/privacy"
              className="hover:text-rose-600 transition-colors"
            >
              Privacy
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="rounded-xl px-3 py-2 text-xs sm:text-sm font-semibold text-[#735562] hover:bg-rose-50 hover:text-[#2A161F] transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white shadow-sm shadow-rose-200/80 hover:from-rose-600 hover:to-pink-700 transition-all"
            >
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden">
          {/* Subtle Romantic Blush Glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-[420px] max-w-4xl rounded-full bg-gradient-to-b from-rose-100/75 via-pink-50/50 to-transparent blur-3xl"
          />

          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-14 sm:pt-16 sm:pb-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Hero Copy */}
              <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
                <div className="inline-flex items-center gap-2 rounded-full border border-rose-200/80 bg-rose-50/90 px-3.5 py-1.5 text-xs font-semibold text-rose-700 shadow-2xs">
                  <Sparkles className="h-3.5 w-3.5 text-rose-500" />
                  <span>AI Relationship Clarity · Private &amp; Judgment-Free</span>
                </div>

                <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#2A161F] leading-[1.12]">
                  Read the signals.{" "}
                  <span className="bg-gradient-to-r from-rose-600 to-pink-600 bg-clip-text text-transparent">
                    Protect your peace.
                  </span>
                </h1>

                <p className="mx-auto lg:mx-0 max-w-xl text-base sm:text-lg leading-relaxed text-[#735562]">
                  Stop overthinking mixed signals. Dilwise separates facts from
                  assumptions, tracks behavioral patterns over time, and helps
                  you make wiser love-life decisions — privately, in English
                  &amp; Hinglish.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-1">
                  <Link
                    href="/signup"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-rose-200/80 hover:from-rose-600 hover:to-pink-700 transition-all"
                  >
                    <span>Start Free</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/login"
                    className="w-full sm:w-auto inline-flex items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-3.5 text-sm font-semibold text-[#2A161F] hover:bg-rose-50/70 transition-colors"
                  >
                    Log In
                  </Link>
                </div>

                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 pt-1 text-xs text-[#735562]">
                  <PrivacyModalTrigger className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer">
                    <ShieldCheck className="h-4 w-4 text-rose-500" />
                    <span>Anonymous profiles</span>
                  </PrivacyModalTrigger>
                  <PrivacyModalTrigger className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer">
                    <Lock className="h-4 w-4 text-rose-500" />
                    <span>Screenshots not saved by default</span>
                  </PrivacyModalTrigger>
                </div>
              </div>

              {/* Interactive Live Demo Playground + Try Your Own Moment */}
              <div className="lg:col-span-6">
                <LandingDemo />
              </div>
            </div>
          </div>
        </section>

        {/* 3-Card Value Props ("Why Dilwise?") */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="text-center max-w-2xl mx-auto space-y-2 mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
              Why Dilwise?
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#2A161F]">
              Clarity that respects both your heart and your standards
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-3xl border border-rose-100 bg-white p-6 shadow-xs space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <CalendarRange className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-[#2A161F]">
                Patterns Over Moments
              </h3>
              <p className="text-sm leading-relaxed text-[#735562]">
                Remembers cues across weeks so one dry text doesn&apos;t derail
                you—and repeated red flags don&apos;t get rationalized away.
              </p>
            </div>

            <div className="rounded-3xl border border-rose-100 bg-white p-6 shadow-xs space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <HeartHandshake className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-[#2A161F]">
                Honest, Not Sugarcoated
              </h3>
              <p className="text-sm leading-relaxed text-[#735562]">
                Gently challenges overthinking, mind-reading, and testing games
                instead of blindly agreeing with anxious assumptions.
              </p>
            </div>

            <div
              id="privacy"
              className="scroll-mt-24 rounded-3xl border border-rose-100 bg-white p-6 shadow-xs space-y-3"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-[#2A161F]">
                Private by Design
              </h3>
              <p className="text-sm leading-relaxed text-[#735562]">
                Anonymous nicknames only, strictly isolated user accounts, raw
                screenshots discarded by default, and one-click history wipe.
              </p>
            </div>
          </div>
        </section>

        {/* How It Works (3 Steps) */}
        <section
          id="how-it-works"
          className="scroll-mt-20 mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16"
        >
          <div className="rounded-3xl border border-rose-100 bg-white p-6 sm:p-10 shadow-xs">
            <div className="text-center max-w-xl mx-auto space-y-2 mb-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
                How It Works
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#2A161F]">
                From spiraling thoughts to a calm next move
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-2xl border border-rose-100/80 bg-[#FFFBFB] p-5 space-y-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-pink-600 text-xs font-bold text-white">
                  1
                </span>
                <h3 className="text-base font-semibold text-[#2A161F]">
                  Create an anonymous profile
                </h3>
                <p className="text-sm leading-relaxed text-[#735562]">
                  Pick a nickname and stage—Crush, Talking Stage, Situationship,
                  or Committed Partner—plus your current goal.
                </p>
              </div>

              <div className="rounded-2xl border border-rose-100/80 bg-[#FFFBFB] p-5 space-y-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-pink-600 text-xs font-bold text-white">
                  2
                </span>
                <h3 className="text-base font-semibold text-[#2A161F]">
                  Share a moment
                </h3>
                <p className="text-sm leading-relaxed text-[#735562]">
                  Type what happened, speak a quick voice note, or drop a chat
                  screenshot to evaluate tone and effort balance.
                </p>
              </div>

              <div className="rounded-2xl border border-rose-100/80 bg-[#FFFBFB] p-5 space-y-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-pink-600 text-xs font-bold text-white">
                  3
                </span>
                <h3 className="text-base font-semibold text-[#2A161F]">
                  Get calm clarity
                </h3>
                <p className="text-sm leading-relaxed text-[#735562]">
                  See objective flags, 2–3 plausible perspectives, and a
                  low-regret, respectful text you can actually send.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-16 pt-4">
          <div className="rounded-3xl border border-rose-200/80 bg-gradient-to-br from-rose-50 via-pink-50/80 to-white p-8 sm:p-12 text-center shadow-sm shadow-rose-100/60 space-y-5">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#2A161F]">
              Ready for clearer decisions?
            </h2>
            <p className="mx-auto max-w-lg text-sm sm:text-base leading-relaxed text-[#735562]">
              Create a private account in seconds and start turning confusing
              moments into grounded insight.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-pink-600 px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-rose-200/80 hover:from-rose-600 hover:to-pink-700 transition-all"
              >
                <span>Create Free Account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-2xl border border-rose-200 bg-white px-6 py-3.5 text-sm font-semibold text-[#2A161F] hover:bg-rose-50 transition-colors"
              >
                I already have an account
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-rose-100 bg-white/70">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 py-6 text-xs text-[#735562]">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <CueWiseLogo size="sm" />
              <span className="font-semibold text-[#2A161F]">Dilwise</span>
            </div>
            <span aria-hidden="true" className="text-rose-200">
              ·
            </span>
            <Link
              href="/privacy"
              className="hover:text-rose-600 transition-colors"
            >
              Privacy Promise
            </Link>
          </div>
          <p className="text-center sm:text-right">
            Dilwise is a structured reflection tool, not a licensed therapist or
            crisis counseling service.
          </p>
        </div>
      </footer>
    </div>
  );
}
