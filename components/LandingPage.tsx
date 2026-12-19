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
    <div className="min-h-dvh flex flex-col bg-[#FAF9F7] text-stone-900">
      {/* Minimal Sticky Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-[#FAF9F7]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 py-3.5">
          <Link href="/" className="flex items-center gap-2.5 group">
            <CueWiseLogo size="md" />
            <span className="text-lg font-bold tracking-tight text-stone-900">
              Dilwise
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600"
          >
            <a
              href="#how-it-works"
              className="hover:text-stone-900 transition-colors"
            >
              How it works
            </a>
            <Link
              href="/privacy"
              className="hover:text-stone-900 transition-colors"
            >
              Privacy
            </Link>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/login"
              className="rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-stone-600 hover:bg-stone-200/50 hover:text-stone-900 transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-rose-800 transition-colors"
            >
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 pb-14 sm:pt-16 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Hero Copy */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700">
                <Sparkles className="h-3.5 w-3.5 text-rose-700" />
                <span>AI Relationship Clarity · Private &amp; Judgment-Free</span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-stone-900 leading-[1.12]">
                Read the signals.{" "}
                <span className="text-rose-700">Protect your peace.</span>
              </h1>

              <p className="mx-auto lg:mx-0 max-w-xl text-base sm:text-lg leading-relaxed text-stone-600">
                Stop overthinking mixed signals. Dilwise separates facts from
                assumptions, tracks behavioral patterns over time, and helps
                you make wiser love-life decisions — privately, in English
                &amp; Hinglish.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3 pt-1">
                <Link
                  href="/signup"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-6 py-3 text-sm font-semibold text-white hover:bg-rose-800 transition-colors"
                >
                  <span>Start Free</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white px-6 py-3 text-sm font-semibold text-stone-900 hover:bg-stone-50 transition-colors"
                >
                  Log In
                </Link>
              </div>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2 pt-1 text-xs text-stone-500">
                <PrivacyModalTrigger className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1 hover:bg-stone-200/50 hover:text-stone-900 transition-colors cursor-pointer">
                  <ShieldCheck className="h-4 w-4 text-rose-700" />
                  <span>Anonymous profiles</span>
                </PrivacyModalTrigger>
                <PrivacyModalTrigger className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1 hover:bg-stone-200/50 hover:text-stone-900 transition-colors cursor-pointer">
                  <Lock className="h-4 w-4 text-rose-700" />
                  <span>Screenshots not saved by default</span>
                </PrivacyModalTrigger>
              </div>
            </div>

            {/* Interactive Live Demo Playground + Try Your Own Moment */}
            <div className="lg:col-span-6">
              <LandingDemo />
            </div>
          </div>
        </section>

        {/* 3-Card Value Props ("Why Dilwise?") */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="text-center max-w-2xl mx-auto space-y-2 mb-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
              Why Dilwise?
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
              Clarity that respects both your heart and your standards
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-rose-700">
                <CalendarRange className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-stone-900">
                Patterns Over Moments
              </h3>
              <p className="text-sm leading-relaxed text-stone-600">
                Remembers cues across weeks so one dry text doesn&apos;t derail
                you—and repeated red flags don&apos;t get rationalized away.
              </p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-rose-700">
                <HeartHandshake className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-stone-900">
                Honest, Not Sugarcoated
              </h3>
              <p className="text-sm leading-relaxed text-stone-600">
                Gently challenges overthinking, mind-reading, and testing games
                instead of blindly agreeing with anxious assumptions.
              </p>
            </div>

            <div
              id="privacy"
              className="scroll-mt-24 rounded-2xl border border-stone-200 bg-white p-6 shadow-2xs space-y-3"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-rose-700">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-base font-semibold text-stone-900">
                Private by Design
              </h3>
              <p className="text-sm leading-relaxed text-stone-600">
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
          <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-10 shadow-2xs">
            <div className="text-center max-w-xl mx-auto space-y-2 mb-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                How It Works
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
                From spiraling thoughts to a calm next move
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="rounded-2xl border border-stone-200 bg-[#FAF9F7] p-5 space-y-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-700 text-xs font-bold text-white">
                  1
                </span>
                <h3 className="text-base font-semibold text-stone-900">
                  Create a private profile
                </h3>
                <p className="text-sm leading-relaxed text-stone-600">
                  Enter any name or alias and pick the current stage—Crush,
                  Talking, Situationship, or Committed—plus your goal.
                </p>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-[#FAF9F7] p-5 space-y-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-700 text-xs font-bold text-white">
                  2
                </span>
                <h3 className="text-base font-semibold text-stone-900">
                  Share a moment
                </h3>
                <p className="text-sm leading-relaxed text-stone-600">
                  Type what happened, record a quick voice note, or attach up to
                  5 chronological chat screenshots.
                </p>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-[#FAF9F7] p-5 space-y-2.5">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-rose-700 text-xs font-bold text-white">
                  3
                </span>
                <h3 className="text-base font-semibold text-stone-900">
                  Get calm clarity
                </h3>
                <p className="text-sm leading-relaxed text-stone-600">
                  Read a direct verdict, tight evidence bullets, and a
                  respectful reply you can actually send.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-16 pt-4">
          <div className="rounded-2xl border border-stone-200 bg-white p-8 sm:p-12 text-center shadow-2xs space-y-5">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
              Ready for clearer decisions?
            </h2>
            <p className="mx-auto max-w-lg text-sm sm:text-base leading-relaxed text-stone-600">
              Create a private account in seconds and start turning confusing
              moments into grounded insight.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/signup"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-rose-700 px-6 py-3 text-sm font-semibold text-white hover:bg-rose-800 transition-colors"
              >
                <span>Create Free Account</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center rounded-xl border border-stone-200 bg-white px-6 py-3 text-sm font-semibold text-stone-900 hover:bg-stone-50 transition-colors"
              >
                I already have an account
              </Link>
            </div>
          </div>
        </section>
      </main>

      {/* Clean Footer */}
      <footer className="border-t border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 py-6 text-xs text-stone-500">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <CueWiseLogo size="sm" />
              <span className="font-semibold text-stone-900">Dilwise</span>
            </div>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <Link
              href="/privacy"
              className="hover:text-stone-900 transition-colors"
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
