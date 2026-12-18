"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  MessageSquareHeart,
  Scale,
  ShieldCheck,
} from "lucide-react";

interface DemoScenario {
  id: string;
  tabLabel: string;
  profileLabel: string;
  goalLabel: string;
  badgeLabel: string;
  badgeKind: "yellow" | "green" | "antisycophancy";
  userPrompt: string;
  facts: string[];
  assumptions: string[];
  otherSide: string;
  messageDraft: string;
  timelineNote: string;
}

const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "canceled-twice",
    tabLabel: "Canceled twice",
    profileLabel: "Alex · Talking Stage",
    goalLabel: "Goal: Seek Clarity",
    badgeLabel: "YELLOW · Consistency",
    badgeKind: "yellow",
    userPrompt:
      "They text me super warmly every night, but they've canceled our plans twice this week without suggesting another day. Am I being strung along?",
    facts: [
      "Texts warmly in the evenings.",
      "Canceled two scheduled plans this week without proposing a specific makeup day.",
    ],
    assumptions: [
      "\"They are intentionally stringing me along or keeping me as a backup.\"",
    ],
    otherSide:
      "They may genuinely enjoy talking with you at night while overcommitting their weekday schedule and feeling awkward about rescheduling. Still, a gentle blind spot is letting repeated cancellations slide without asking for concrete follow-through.",
    messageDraft:
      "I've really liked chatting with you, though I want to make sure we're both prioritizing meeting up. Which day next week actually works for you?",
    timelineNote: "Automatically logged to Alex's pattern timeline",
  },
  {
    id: "dry-work-reply",
    tabLabel: "Dry work reply",
    profileLabel: "Jordan · Committed Partner",
    goalLabel: "Goal: Improve Communication",
    badgeLabel: "GREEN · Communication",
    badgeKind: "green",
    userPrompt:
      "They took 4 hours to reply and just sent 'swamped at work, let's call at 9pm'. Why does it feel so cold and distant?",
    facts: [
      "Replied after 4 hours during a workday.",
      "Communicated clearly they were busy and proposed a specific time (9pm call).",
    ],
    assumptions: [
      "\"Short phrasing means they're losing feelings or annoyed with me.\"",
    ],
    otherSide:
      "When someone is genuinely slammed mid-shift, sending a brief heads-up with an exact call time is actually how they protect time to be present with you later—not a sign of emotional withdrawal.",
    messageDraft:
      "Sounds like a nonstop day—good luck wrapping up! Looking forward to catching up at 9pm.",
    timelineNote: "Logged as GREEN · Communication (partner's objective follow-through)",
  },
  {
    id: "leave-on-read",
    tabLabel: "Leave them on read?",
    profileLabel: "Sam · Situationship",
    goalLabel: "Goal: Set a Boundary",
    badgeLabel: "Anti-Sycophancy Check",
    badgeKind: "antisycophancy",
    userPrompt:
      "They took all day to answer my last text. Should I leave them on read for 3 days so they miss me and start chasing?",
    facts: [
      "Their reply took longer than you hoped.",
      "You're considering withholding replies for 3 days to test their reaction.",
    ],
    assumptions: [
      "\"Ignoring them will prove how much they care or make them invest more.\"",
    ],
    otherSide:
      "To them, suddenly going silent for 3 days usually reads as disinterest rather than a wake-up call—and testing games often push away the kind of direct, secure partner you actually want.",
    messageDraft:
      "Hey! I notice slower texting leaves me guessing a bit. I'd love to catch up properly—are you free for a quick call Thursday?",
    timelineNote: "No toxic tactic validated · Grounded alternative suggested",
  },
];

const BADGE_STYLES: Record<DemoScenario["badgeKind"], string> = {
  yellow: "border-amber-200 bg-amber-50 text-amber-800",
  green: "border-emerald-200 bg-emerald-50 text-emerald-800",
  antisycophancy: "border-rose-200 bg-rose-50 text-rose-700",
};

export const PENDING_DRAFT_STORAGE_KEY = "dilwise_pending_draft";

export function LandingDemo() {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string>(DEMO_SCENARIOS[0].id);
  const [showOtherSide, setShowOtherSide] = useState(false);
  const [copied, setCopied] = useState(false);

  const [momentDraft, setMomentDraft] = useState("");
  const [draftError, setDraftError] = useState<string | null>(null);

  const scenario =
    DEMO_SCENARIOS.find((s) => s.id === activeId) ?? DEMO_SCENARIOS[0];

  const handleTabChange = (id: string) => {
    setActiveId(id);
    setShowOtherSide(false);
    setCopied(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(scenario.messageDraft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleTryMomentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = momentDraft.trim();
    if (!trimmed) {
      setDraftError(
        "Type or paste a quick moment first so we can save it for your workspace."
      );
      return;
    }

    try {
      window.sessionStorage.setItem(PENDING_DRAFT_STORAGE_KEY, trimmed);
    } catch {
      // Ignore storage errors if blocked
    }
    router.push("/signup");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-3xl border border-rose-100 bg-white p-4 sm:p-6 shadow-xl shadow-rose-100/60 space-y-4">
        {/* 3 Clickable Scenario Tabs */}
        <div
          role="tablist"
          aria-label="Interactive Dilwise scenarios"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {DEMO_SCENARIOS.map((item) => {
            const isActive = item.id === scenario.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTabChange(item.id)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-xs shadow-rose-200/80"
                    : "border border-rose-100 bg-[#FFFBFB] text-[#735562] hover:border-rose-200 hover:bg-rose-50/70 hover:text-[#2A161F]"
                }`}
              >
                {item.tabLabel}
              </button>
            );
          })}
        </div>

        {/* Mock Profile & Calibration Badge Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100/80 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-50 text-xs font-bold text-rose-600">
              {scenario.profileLabel[0]}
            </span>
            <div>
              <p className="text-xs font-semibold text-[#2A161F]">
                {scenario.profileLabel}
              </p>
              <p className="text-[11px] text-[#735562]">
                {scenario.goalLabel}
              </p>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${BADGE_STYLES[scenario.badgeKind]}`}
          >
            {scenario.badgeKind === "yellow" && (
              <AlertTriangle className="h-3 w-3 text-amber-600" />
            )}
            {scenario.badgeKind === "green" && (
              <CheckCircle2 className="h-3 w-3 text-emerald-600" />
            )}
            {scenario.badgeKind === "antisycophancy" && (
              <ShieldCheck className="h-3 w-3 text-rose-600" />
            )}
            <span>{scenario.badgeLabel}</span>
          </span>
        </div>

        {/* User Prompt Bubble */}
        <div className="flex justify-end">
          <div className="max-w-[92%] rounded-2xl rounded-br-md bg-[#2A161F] px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed text-white shadow-2xs">
            {scenario.userPrompt}
          </div>
        </div>

        {/* Facts vs Assumptions */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#735562]">
            <Scale className="h-3.5 w-3.5 text-rose-500" />
            <span>Facts vs. Assumptions</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="rounded-2xl border border-rose-100 bg-[#FFFBFB] p-3 space-y-1">
              <p className="text-[11px] font-semibold text-[#2A161F]">
                Observed Facts
              </p>
              <ul className="space-y-1 text-xs leading-relaxed text-[#735562] list-disc pl-4">
                {scenario.facts.map((fact, idx) => (
                  <li key={idx}>{fact}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl border border-rose-100 bg-[#FFFBFB] p-3 space-y-1">
              <p className="text-[11px] font-semibold text-[#2A161F]">
                Assumptions to Check
              </p>
              <ul className="space-y-1 text-xs leading-relaxed text-[#735562] list-disc pl-4">
                {scenario.assumptions.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Interactive "Show the other side" Toggle */}
        <div className="space-y-2">
          <button
            type="button"
            aria-expanded={showOtherSide}
            onClick={() => setShowOtherSide((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:border-rose-300 hover:bg-rose-50 transition-colors"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-rose-500" />
            <span>
              {showOtherSide ? "Hide the other side" : "Show the other side"}
            </span>
          </button>

          {showOtherSide && (
            <div className="rounded-2xl border border-rose-200/80 bg-rose-50/60 p-3 space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-rose-700">
                Their Perspective &amp; Potential Blind Spot
              </p>
              <p className="text-xs leading-relaxed text-[#2A161F]">
                {scenario.otherSide}
              </p>
            </div>
          )}
        </div>

        {/* Interactive Suggested Message Draft with Copy */}
        <div className="rounded-2xl border border-rose-200/80 bg-pink-50/70 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-800">
              <MessageSquareHeart className="h-3.5 w-3.5 text-rose-600" />
              Suggested Message Draft
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-medium text-rose-700 hover:bg-rose-50 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-emerald-600" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  Copy
                </>
              )}
            </button>
          </div>
          <p className="text-xs sm:text-[13px] italic leading-relaxed text-[#2A161F]">
            &ldquo;{scenario.messageDraft}&rdquo;
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-[#735562]">
          <BookmarkCheck className="h-3.5 w-3.5 shrink-0 text-rose-500" />
          <span>{scenario.timelineNote}</span>
        </div>
      </div>

      {/* 2. "Try Your Own Moment" Zero-Friction Funnel */}
      <form
        onSubmit={handleTryMomentSubmit}
        className="rounded-2xl border border-rose-200 bg-white p-3 sm:p-3.5 shadow-sm shadow-rose-100/50 space-y-2"
      >
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <input
            type="text"
            value={momentDraft}
            onChange={(e) => {
              setMomentDraft(e.target.value);
              if (draftError) setDraftError(null);
            }}
            placeholder="Paste a confusing text or describe what happened..."
            aria-label="Paste a confusing text or describe what happened"
            className="flex-1 rounded-xl border border-rose-100 bg-[#FFFBFB] px-3.5 py-2.5 text-xs sm:text-sm text-[#2A161F] placeholder:text-[#735562]/70 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
          />
          <button
            type="submit"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white shadow-xs shadow-rose-200/80 hover:from-rose-600 hover:to-pink-700 transition-all"
          >
            <span>Analyze Privately</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {draftError ? (
          <p className="px-1 text-[11px] text-red-600">{draftError}</p>
        ) : (
          <p className="flex items-center gap-1.5 px-1 text-[11px] text-[#735562]">
            <Lock className="h-3 w-3 shrink-0 text-rose-500" />
            <span>
              Your text stays in your browser until you create a free private
              account.
            </span>
          </p>
        )}
      </form>
    </div>
  );
}
