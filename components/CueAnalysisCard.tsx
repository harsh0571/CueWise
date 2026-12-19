"use client";

import { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  Copy,
  Loader2,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { CARD_NEGATIVE_TAGS, type CueWiseResponse } from "@/lib/schemas";
import { SafetyBanner } from "./SafetyBanner";

interface CueAnalysisCardProps {
  analysis: CueWiseResponse;
  messageId?: string;
  hasScreenshots?: boolean;
  isSwappedPerspective?: boolean;
  swapping?: boolean;
  onSwapPerspective?: () => void;
  onUnauthorized?: () => void;
  onUseClarifyingPrompt?: (question: string) => void;
}

const FLAG_DOT: Record<"GREEN" | "YELLOW" | "RED", string> = {
  GREEN: "bg-emerald-600",
  YELLOW: "bg-amber-500",
  RED: "bg-red-600",
};

function deriveRead(analysis: CueWiseResponse): string {
  if (analysis.theRead?.trim()) {
    return analysis.theRead.trim();
  }
  const topInterp = analysis.plausibleInterpretations[0]?.explanation?.trim();
  if (topInterp) return topInterp;
  const firstFact = analysis.factsVsAssumptions.facts[0]?.trim();
  if (firstFact) return firstFact;
  return analysis.recommendedNextStep.rationale.trim();
}

function deriveKeySignals(analysis: CueWiseResponse): string[] {
  if (analysis.keySignals && analysis.keySignals.length > 0) {
    return analysis.keySignals.slice(0, 3);
  }
  const combined = [
    ...analysis.signalBreakdown.redFlags,
    ...analysis.signalBreakdown.yellowFlags,
    ...analysis.signalBreakdown.greenFlags,
    ...analysis.factsVsAssumptions.facts,
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  return combined.slice(0, 3);
}

export function CueAnalysisCard({
  analysis,
  messageId,
  hasScreenshots = false,
  isSwappedPerspective = false,
  swapping = false,
  onSwapPerspective,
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
      <div className="max-w-[90%] text-sm leading-relaxed text-stone-800">
        <p className="whitespace-pre-wrap">{analysis.chatReply.trim()}</p>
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
      // Non-blocking feedback interaction
    } finally {
      setSavingVote(false);
    }
  };

  const theRead = deriveRead(analysis);
  const signals = deriveKeySignals(analysis);
  const nextAction = analysis.recommendedNextStep.action?.trim();
  const nextRationale = analysis.recommendedNextStep.rationale?.trim();
  const draft = analysis.recommendedNextStep.suggestedMessageDraft?.trim();

  return (
    <div className="space-y-4 rounded-2xl border border-stone-200/90 bg-white p-4 sm:p-5 text-stone-900 shadow-2xs">
      {/* Optional 1-line screenshot sender/receiver assumption */}
      {analysis.perspectiveNote?.trim() && (
        <p className="text-xs italic text-stone-500">
          {analysis.perspectiveNote.trim()}
        </p>
      )}

      {/* 1. The Read (2 sentences max) */}
      <section className="space-y-1">
        <h3 className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
          The Read
        </h3>
        <p className="text-sm leading-relaxed text-stone-900">{theRead}</p>
      </section>

      {/* 2. Key Signals (2-3 tight bullets) */}
      {signals.length > 0 && (
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
            Key Signals
          </h3>
          <ul className="space-y-1.5 text-sm leading-relaxed text-stone-700">
            {signals.map((item, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span
                  aria-hidden="true"
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-700/70"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 3. Best Next Move (+ optional copyable reply) */}
      {(nextAction || nextRationale || draft) && (
        <section className="space-y-2.5 border-t border-stone-100 pt-3.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
            Best Next Move
          </h3>
          <div className="space-y-1">
            {nextAction && (
              <p className="text-sm font-medium leading-relaxed text-stone-900">
                {nextAction}
              </p>
            )}
            {nextRationale && nextRationale !== theRead && (
              <p className="text-xs leading-relaxed text-stone-600">
                {nextRationale}
              </p>
            )}
          </div>

          {draft && (
            <div className="rounded-xl border border-stone-200 bg-[#FAF9F7] px-3.5 py-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-stone-500">
                  Suggested reply
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyDraft(draft)}
                  className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-700 hover:bg-stone-50 transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-600" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-sm leading-relaxed text-stone-900">
                &ldquo;{draft}&rdquo;
              </p>
            </div>
          )}
        </section>
      )}

      {/* Optional Clarifying Question (concise inline prompt) */}
      {analysis.clarifyingQuestions.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs text-stone-600">
          <span>
            <strong className="font-medium text-stone-800">Quick check:</strong>{" "}
            {analysis.clarifyingQuestions[0]}
          </span>
          {onUseClarifyingPrompt && (
            <button
              type="button"
              onClick={() => onUseClarifyingPrompt("To clarify: ")}
              className="shrink-0 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-50 transition-colors"
            >
              Answer
            </button>
          )}
        </div>
      )}

      {/* Optional secondary controls row: Swap who's who + Show other side */}
      {(hasScreenshots || analysis.otherSidePerspective?.trim()) && (
        <div className="space-y-2 pt-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {hasScreenshots && onSwapPerspective && (
              <button
                type="button"
                onClick={onSwapPerspective}
                disabled={swapping}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 hover:text-stone-900 disabled:opacity-50 transition-colors"
              >
                {swapping ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowLeftRight className="h-3.5 w-3.5" />
                )}
                <span>
                  {swapping
                    ? "Re-analyzing..."
                    : isSwappedPerspective
                      ? "Swapped · Swap back & re-analyze"
                      : "Wrong sender/receiver? Swap & re-analyze"}
                </span>
              </button>
            )}

            {analysis.otherSidePerspective?.trim() && (
              <button
                type="button"
                aria-expanded={showOtherSide}
                onClick={() => setShowOtherSide((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-stone-500 hover:bg-stone-100 hover:text-stone-800 transition-colors"
              >
                <span>
                  {showOtherSide ? "Hide the other side" : "Show the other side"}
                </span>
              </button>
            )}
          </div>

          {showOtherSide && analysis.otherSidePerspective?.trim() && (
            <p className="rounded-xl border border-stone-200/80 bg-[#FAF9F7] px-3.5 py-2.5 text-xs leading-relaxed text-stone-700">
              {analysis.otherSidePerspective.trim()}
            </p>
          )}
        </div>
      )}

      {/* Subtle Footer: Timeline cue + helpfulness rating */}
      <div className="flex flex-col gap-2 border-t border-stone-100 pt-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
          <div className="flex items-center gap-1.5 min-w-0">
            {analysis.extractedCue ? (
              <>
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${FLAG_DOT[analysis.extractedCue.flagType]}`}
                />
                <span className="truncate">
                  Logged: {analysis.extractedCue.category}
                </span>
              </>
            ) : (
              <span className="truncate">{analysis.disclaimerNote}</span>
            )}
          </div>

          {messageId && (
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[11px] text-stone-400">
                {cardVote ? "Thanks" : "Helpful?"}
              </span>
              <button
                type="button"
                disabled={savingVote}
                onClick={() => void submitCardFeedback(true)}
                aria-label="Helpful analysis"
                aria-pressed={cardVote === "up"}
                className={`rounded-lg p-1 transition-colors ${
                  cardVote === "up"
                    ? "bg-emerald-50 text-emerald-700"
                    : "text-stone-400 hover:bg-stone-100 hover:text-stone-700"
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
                className={`rounded-lg p-1 transition-colors ${
                  cardVote === "down"
                    ? "bg-rose-50 text-rose-700"
                    : "text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                }`}
              >
                <ThumbsDown className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {messageId && cardVote === "down" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-stone-500">What felt off?</span>
            {CARD_NEGATIVE_TAGS.map((tag) => {
              const isSelected = selectedTag === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  disabled={savingVote}
                  onClick={() => void submitCardFeedback(false, tag)}
                  className={`rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                    isSelected
                      ? "border-rose-700 bg-rose-50 text-rose-800"
                      : "border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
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
