"use client";

import { useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowLeftRight,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  HelpCircle,
  MessageSquareQuote,
  Scale,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { CARD_NEGATIVE_TAGS, type CueWiseResponse } from "@/lib/schemas";
import { SafetyBanner } from "./SafetyBanner";

interface CueAnalysisCardProps {
  analysis: CueWiseResponse;
  messageId?: string;
  onUnauthorized?: () => void;
  onUseClarifyingPrompt?: (question: string) => void;
}

const LIKELIHOOD_STYLES: Record<"High" | "Medium" | "Low", string> = {
  High: "bg-rose-50 text-rose-700 border-rose-200",
  Medium: "bg-[#FFFBFB] text-[#735562] border-rose-100",
  Low: "bg-[#FFFBFB] text-[#735562]/80 border-rose-100/80",
};

const FLAG_STYLES = {
  GREEN: "bg-emerald-50 text-emerald-800 border-emerald-200",
  YELLOW: "bg-amber-50 text-amber-800 border-amber-200",
  RED: "bg-red-50 text-red-800 border-red-300",
};

export function CueAnalysisCard({
  analysis,
  messageId,
  onUnauthorized,
  onUseClarifyingPrompt,
}: CueAnalysisCardProps) {
  const [copied, setCopied] = useState(false);
  const [showOtherSide, setShowOtherSide] = useState(false);
  const [cardVote, setCardVote] = useState<"up" | "down" | null>(null);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [savingVote, setSavingVote] = useState(false);

  if (analysis.safetyTriggered || analysis.responseMode === "SAFETY") {
    return (
      <SafetyBanner
        guidance={analysis.safetyGuidance}
        disclaimerNote={analysis.disclaimerNote}
      />
    );
  }

  if (analysis.responseMode === "CHAT" && analysis.chatReply?.trim()) {
    return (
      <div className="flex justify-start">
        <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-bl-md border border-rose-200/80 bg-white px-4 py-3 text-sm leading-relaxed text-[#2A161F] shadow-xs shadow-rose-100/40">
          <p className="whitespace-pre-wrap">{analysis.chatReply.trim()}</p>
        </div>
      </div>
    );
  }

  const handleCopyDraft = async (draft: string) => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const submitCardFeedback = async (
    helpful: boolean,
    categoryTag?: string
  ) => {
    if (!messageId || savingVote) return;
    setSavingVote(true);
    setCardVote(helpful ? "up" : "down");
    if (helpful) {
      setSelectedTag(null);
    } else if (categoryTag) {
      setSelectedTag(categoryTag);
    }

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "CARD_RATING",
          helpful,
          category: categoryTag,
          messageId,
        }),
      });
      if (res.status === 401) {
        onUnauthorized?.();
      }
    } catch {
      // Keep card interaction lightweight and non-intrusive
    } finally {
      setSavingVote(false);
    }
  };

  const hasSignals =
    analysis.signalBreakdown.greenFlags.length > 0 ||
    analysis.signalBreakdown.yellowFlags.length > 0 ||
    analysis.signalBreakdown.redFlags.length > 0;

  return (
    <div className="rounded-2xl border border-rose-100 bg-white p-4 sm:p-5 shadow-sm shadow-rose-100/40 space-y-4 text-[#2A161F]">
      {/* 1. Clarifying Check */}
      {analysis.clarifyingQuestions.length > 0 && (
        <section className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-700">
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span>Clarifying Check</span>
          </div>
          <ul className="space-y-1.5">
            {analysis.clarifyingQuestions.map((q, idx) => (
              <li
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-sm text-[#2A161F]"
              >
                <span>{q}</span>
                {onUseClarifyingPrompt && (
                  <button
                    type="button"
                    onClick={() => onUseClarifyingPrompt(`To clarify: `)}
                    className="self-start shrink-0 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    Answer this
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 2. Facts vs. Assumptions */}
      <section className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#735562]">
          <Scale className="h-4 w-4 text-rose-500" />
          <span>Facts vs. Assumptions</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-rose-100 bg-[#FFFBFB] p-3 space-y-1.5">
            <p className="text-xs font-semibold text-[#2A161F]">
              Observed Facts
            </p>
            {analysis.factsVsAssumptions.facts.length > 0 ? (
              <ul className="space-y-1 text-xs sm:text-[13px] leading-relaxed text-[#2A161F] list-disc pl-4">
                {analysis.factsVsAssumptions.facts.map((fact, idx) => (
                  <li key={idx}>{fact}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#735562]">
                No specific factual events listed yet.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-rose-100 bg-[#FFFBFB] p-3 space-y-1.5">
            <p className="text-xs font-semibold text-[#2A161F]">
              Assumptions / Interpretations to Check
            </p>
            {analysis.factsVsAssumptions.assumptions.length > 0 ? (
              <ul className="space-y-1 text-xs sm:text-[13px] leading-relaxed text-[#735562] list-disc pl-4">
                {analysis.factsVsAssumptions.assumptions.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-[#735562]">
                No unverified assumptions flagged.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 3. Signal Breakdown (Distinct Flag Semantics) */}
      {hasSignals && (
        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#735562]">
            Signal Breakdown
          </p>
          <div className="space-y-2">
            {analysis.signalBreakdown.greenFlags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {analysis.signalBreakdown.greenFlags.map((flag, idx) => (
                  <span
                    key={`g-${idx}`}
                    className="inline-flex items-start gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs text-emerald-900"
                  >
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>{flag}</span>
                  </span>
                ))}
              </div>
            )}

            {analysis.signalBreakdown.yellowFlags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {analysis.signalBreakdown.yellowFlags.map((flag, idx) => (
                  <span
                    key={`y-${idx}`}
                    className="inline-flex items-start gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs text-amber-900"
                  >
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                    <span>{flag}</span>
                  </span>
                ))}
              </div>
            )}

            {analysis.signalBreakdown.redFlags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {analysis.signalBreakdown.redFlags.map((flag, idx) => (
                  <span
                    key={`r-${idx}`}
                    className="inline-flex items-start gap-1.5 rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-800"
                  >
                    <AlertOctagon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
                    <span>{flag}</span>
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4. Plausible Interpretations */}
      {analysis.plausibleInterpretations.length > 0 && (
        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#735562]">
            Plausible Interpretations
          </p>
          <div className="space-y-2">
            {analysis.plausibleInterpretations.map((interp, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-rose-100 bg-[#FFFBFB] p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#2A161F]">
                    {interp.title}
                  </span>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${LIKELIHOOD_STYLES[interp.likelihood]}`}
                  >
                    {interp.likelihood} likelihood
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] leading-relaxed text-[#735562]">
                  {interp.explanation}
                </p>
              </div>
            ))}
          </div>

          {/* Show the Other Side (Anti-Sycophancy Perspective Toggle) */}
          {analysis.otherSidePerspective?.trim() && (
            <div className="pt-1 space-y-2">
              <button
                type="button"
                aria-expanded={showOtherSide}
                onClick={() => setShowOtherSide((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 hover:border-rose-300 transition-colors"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-rose-500" />
                <span>
                  {showOtherSide ? "Hide the other side" : "Show the other side"}
                </span>
              </button>

              {showOtherSide && (
                <div className="rounded-xl border border-rose-200/80 bg-rose-50/60 p-3.5 space-y-1 animate-in fade-in duration-150">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
                    Their Perspective &amp; Potential Blind Spot
                  </p>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-[#2A161F]">
                    {analysis.otherSidePerspective}
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 5. Recommended Next Step */}
      <section className="rounded-xl border border-rose-100 bg-rose-50/40 p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-700">
          <Compass className="h-4 w-4 text-rose-600" />
          <span>Recommended Next Step</span>
        </div>
        <p className="text-sm font-semibold text-[#2A161F]">
          {analysis.recommendedNextStep.action}
        </p>
        <p className="text-xs sm:text-[13px] leading-relaxed text-[#735562]">
          {analysis.recommendedNextStep.rationale}
        </p>

        {analysis.recommendedNextStep.suggestedMessageDraft && (
          <div className="rounded-xl border border-rose-200/80 bg-pink-50/70 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-800">
                <MessageSquareQuote className="h-3.5 w-3.5 text-rose-600" />
                Suggested Message Draft
              </span>
              <button
                type="button"
                onClick={() =>
                  handleCopyDraft(
                    analysis.recommendedNextStep.suggestedMessageDraft!
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
            <p className="text-sm italic leading-relaxed text-[#2A161F]">
              &ldquo;{analysis.recommendedNextStep.suggestedMessageDraft}&rdquo;
            </p>
          </div>
        )}
      </section>

      {/* Footer: Logged Cue, Disclaimer & Subtle Rating */}
      <div className="flex flex-col gap-2.5 border-t border-rose-100/80 pt-2.5">
        {analysis.extractedCue && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#735562]">
            <span className="inline-flex items-center gap-1 font-medium text-[#2A161F]">
              <BookmarkCheck className="h-3.5 w-3.5 text-rose-600" />
              Logged to Timeline:
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${FLAG_STYLES[analysis.extractedCue.flagType]}`}
            >
              {analysis.extractedCue.flagType} · {analysis.extractedCue.category}
            </span>
            <span className="text-[#735562]">
              {analysis.extractedCue.summary}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11px] leading-relaxed text-[#735562]/80">
            {analysis.disclaimerNote}
          </p>

          {messageId && (
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[11px] text-[#735562]">
                {cardVote ? "Thanks!" : "Helpful?"}
              </span>
              <button
                type="button"
                disabled={savingVote}
                onClick={() => void submitCardFeedback(true)}
                aria-label="Helpful analysis"
                aria-pressed={cardVote === "up"}
                className={`rounded-lg border p-1 transition-colors ${
                  cardVote === "up"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-rose-100 bg-white text-[#735562] hover:border-rose-200 hover:bg-rose-50 hover:text-[#2A161F]"
                }`}
              >
                <ThumbsUp className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={savingVote}
                onClick={() => void submitCardFeedback(false)}
                aria-label="Not helpful"
                aria-pressed={cardVote === "down"}
                className={`rounded-lg border p-1 transition-colors ${
                  cardVote === "down"
                    ? "border-rose-300 bg-rose-50 text-rose-700"
                    : "border-rose-100 bg-white text-[#735562] hover:border-rose-200 hover:bg-rose-50 hover:text-[#2A161F]"
                }`}
              >
                <ThumbsDown className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {messageId && cardVote === "down" && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] text-[#735562]">What felt off?</span>
            {CARD_NEGATIVE_TAGS.map((tag) => {
              const isSelected = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  disabled={savingVote}
                  onClick={() => void submitCardFeedback(false, tag)}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    isSelected
                      ? "border-rose-300 bg-rose-100 text-rose-800"
                      : "border-rose-100 bg-[#FFFBFB] text-[#735562] hover:border-rose-200 hover:bg-rose-50"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
