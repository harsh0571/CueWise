import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ImageOff,
  Lock,
  ShieldCheck,
  Trash2,
  UserRoundCheck,
} from "lucide-react";
import { CueWiseLogo } from "@/components/CueWiseLogo";

export const metadata: Metadata = {
  title: "Privacy Promise",
  description:
    "How Dilwise protects your relationship reflections: anonymous nicknames by default, strict account isolation, discarded screenshots, and one-click history wipe.",
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    title: "Privacy Promise | Dilwise",
    description:
      "Anonymous nicknames by default, strictly isolated accounts, screenshots discarded in-flight, and one-click permanent history wipe.",
    url: "/privacy",
    siteName: "Dilwise",
    type: "website",
    locale: "en_IN",
  },
};

const PRIVACY_PILLARS = [
  {
    title: "Anonymous by default",
    description:
      "Track situations using any nickname you like (such as \"Alex\" or \"Crush #1\"). Dilwise never asks for your partner's real name, phone number, or social handles.",
    Icon: UserRoundCheck,
  },
  {
    title: "Strictly isolated accounts",
    description:
      "Every profile, conversation turn, and logged behavioral cue is scoped to your authenticated account on the server. Other users can never access or infer your profiles.",
    Icon: Lock,
  },
  {
    title: "Screenshots aren't stored",
    description:
      "When you upload a chat screenshot for tone and effort analysis, the image is evaluated in-flight and discarded immediately afterward rather than stored in permanent galleries.",
    Icon: ImageOff,
  },
  {
    title: "One-click permanent wipe",
    description:
      "Ready to move on or clear a chapter? Deleting a relationship profile permanently erases that profile along with every saved message and timeline cue from the database.",
    Icon: Trash2,
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-dvh flex flex-col bg-[#FFFBFB] text-[#2A161F]">
      <header className="sticky top-0 z-30 border-b border-rose-100/90 bg-[#FFFBFB]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 sm:px-6 py-3.5">
          <Link href="/" className="flex items-center gap-2.5">
            <CueWiseLogo size="md" />
            <span className="text-lg font-bold tracking-tight text-[#2A161F]">
              Dilwise
            </span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-medium text-[#735562] hover:bg-rose-50 hover:text-[#2A161F] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Home</span>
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

      <main className="flex-1 mx-auto w-full max-w-4xl px-4 sm:px-6 py-10 sm:py-16 space-y-10">
        <section className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-rose-200/80 bg-rose-50/90 px-3.5 py-1.5 text-xs font-semibold text-rose-700">
            <ShieldCheck className="h-3.5 w-3.5 text-rose-500" />
            <span>Dilwise Privacy Promise</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#2A161F]">
            Built for calm reflection, not data collection.
          </h1>
          <p className="max-w-2xl text-sm sm:text-base leading-relaxed text-[#735562]">
            Your love life isn&apos;t content for an algorithm. Dilwise is
            designed from the ground up so you can unpack confusing texts,
            mixed signals, and boundaries in a private space you control.
          </p>
        </section>

        <section
          aria-labelledby="privacy-guarantees-heading"
          className="space-y-4"
        >
          <h2
            id="privacy-guarantees-heading"
            className="text-lg font-semibold text-[#2A161F]"
          >
            Four core privacy guarantees
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {PRIVACY_PILLARS.map(({ title, description, Icon }) => (
              <div
                key={title}
                className="rounded-3xl border border-rose-100 bg-white p-5 sm:p-6 shadow-xs space-y-2.5"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-[#2A161F]">
                  {title}
                </h3>
                <p className="text-sm leading-relaxed text-[#735562]">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-rose-100 bg-white p-6 sm:p-7 space-y-3 shadow-xs">
          <h2 className="text-base sm:text-lg font-semibold text-[#2A161F]">
            Notifications &amp; reflection boundaries
          </h2>
          <p className="text-sm leading-relaxed text-[#735562]">
            Optional Web Push check-in nudges use strictly generic, discreet
            copy (&ldquo;Dilwise — Take 1 minute to check in on your
            week?&rdquo;) and never expose partner nicknames, chat text, or
            timeline flags on your lock screen.
          </p>
          <p className="text-xs leading-relaxed text-[#735562]">
            Note: Dilwise is a structured reflection tool, not a licensed
            therapist, medical provider, or emergency crisis service.
          </p>
        </section>
      </main>

      <footer className="border-t border-rose-100 bg-white/70">
        <div className="mx-auto flex max-w-4xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 py-6 text-xs text-[#735562]">
          <div className="flex items-center gap-2">
            <CueWiseLogo size="sm" />
            <span className="font-semibold text-[#2A161F]">Dilwise</span>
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
