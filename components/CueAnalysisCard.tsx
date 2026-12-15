"use client";

import { useState } from "react";
import {
  AlertTriangle,
  BookmarkCheck,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  HelpCircle,
  MessageSquareQuote,
  Scale,
  ShieldAlert,
} from "lucide-react";
import type { CueWiseResponse } from "@/lib/schemas";
import { SafetyBanner } from "./SafetyBanner";

interface CueAnalysisCardProps {
  analysis: CueWiseResponse;
  onUseClarifyingPrompt?: (question: string) => void;
}

const LIKELIHOOD_STYLES: Record<"High" | "Medium" | "Low", string> = {
  High: "bg-teal-50 text-teal-800 border-teal-200",
  Medium: "bg-stone-100 text-slate-700 border-stone-200",
  Low: "bg-stone-50 text-slate-500 border-stone-200",
};

const FLAG_STYLES = {
  GREEN: "bg-emerald-50 text-emerald-800 border-emerald-200",
  YELLOW: "bg-amber-50 text-amber-800 border-amber-200",
  RED: "bg-rose-50 text-rose-800 border-rose-200",
};

export function CueAnalysisCard({
  analysis,
  onUseClarifyingPrompt,
}: CueAnalysisCardProps) {
  const [copied, setCopied] = useState(false);

  if (analysis.safetyTriggered) {
    return (
      <SafetyBanner
        guidance={analysis.safetyGuidance}
        disclaimerNote={analysis.disclaimerNote}
      />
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

  const hasSignals =
    analysis.signalBreakdown.greenFlags.length > 0 ||
    analysis.signalBreakdown.yellowFlags.length > 0 ||
    analysis.signalBreakdown.redFlags.length > 0;

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-sm space-y-4 text-slate-800">
      {/* 1. Clarifying Check */}
      {analysis.clarifyingQuestions.length > 0 && (
        <section className="rounded-xl border border-teal-200/80 bg-teal-50/60 p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-800">
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span>Clarifying Check</span>
          </div>
          <ul className="space-y-1.5">
            {analysis.clarifyingQuestions.map((q, idx) => (
              <li
                key={idx}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 text-sm text-slate-700"
              >
                <span>{q}</span>
                {onUseClarifyingPrompt && (
                  <button
                    type="button"
                    onClick={() => onUseClarifyingPrompt(`To clarify: `)}
                    className="self-start shrink-0 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 transition-colors"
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
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          <Scale className="h-4 w-4 text-slate-600" />
          <span>Facts vs. Assumptions</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 space-y-1.5">
            <p className="text-xs font-semibold text-slate-700">
              Observed Facts
            </p>
            {analysis.factsVsAssumptions.facts.length > 0 ? (
              <ul className="space-y-1 text-xs sm:text-[13px] leading-relaxed text-slate-700 list-disc pl-4">
                {analysis.factsVsAssumptions.facts.map((fact, idx) => (
                  <li key={idx}>{fact}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                No specific factual events listed yet.
              </p>
            )}
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 space-y-1.5">
            <p className="text-xs font-semibold text-slate-700">
              Assumptions / Interpretations to Check
            </p>
            {analysis.factsVsAssumptions.assumptions.length > 0 ? (
              <ul className="space-y-1 text-xs sm:text-[13px] leading-relaxed text-slate-600 list-disc pl-4">
                {analysis.factsVsAssumptions.assumptions.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-slate-500">
                No unverified assumptions flagged.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 3. Signal Breakdown */}
      {hasSignals && (
        <section className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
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
                    className="inline-flex items-start gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs text-rose-900"
                  >
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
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
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Plausible Interpretations
          </p>
          <div className="space-y-2">
            {analysis.plausibleInterpretations.map((interp, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-stone-200 bg-stone-50/40 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">
                    {interp.title}
                  </span>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${LIKELIHOOD_STYLES[interp.likelihood]}`}
                  >
                    {interp.likelihood} likelihood
                  </span>
                </div>
                <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
                  {interp.explanation}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. Recommended Next Step */}
      <section className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-700">
          <Compass className="h-4 w-4 text-teal-700" />
          <span>Recommended Next Step</span>
        </div>
        <p className="text-sm font-semibold text-slate-900">
          {analysis.recommendedNextStep.action}
        </p>
        <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
          {analysis.recommendedNextStep.rationale}
        </p>

        {analysis.recommendedNextStep.suggestedMessageDraft && (
          <div className="rounded-xl border border-stone-200 bg-white p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <MessageSquareQuote className="h-3.5 w-3.5 text-teal-700" />
                Suggested Message Draft
              </span>
              <button
                type="button"
                onClick={() =>
                  handleCopyDraft(
                    analysis.recommendedNextStep.suggestedMessageDraft!
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-stone-100 transition-colors"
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
            <p className="text-sm italic leading-relaxed text-slate-800">
              &ldquo;{analysis.recommendedNextStep.suggestedMessageDraft}&rdquo;
            </p>
          </div>
        )}
      </section>

      {/* Footer: Logged Cue & Disclaimer */}
      <div className="flex flex-col gap-2 border-t border-stone-100 pt-2.5">
        {analysis.extractedCue && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
              <BookmarkCheck className="h-3.5 w-3.5 text-teal-700" />
              Logged to Timeline:
            </span>
            <span
              className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${FLAG_STYLES[analysis.extractedCue.flagType]}`}
            >
              {analysis.extractedCue.flagType} · {analysis.extractedCue.category}
            </span>
            <span className="text-slate-600">
              {analysis.extractedCue.summary}
            </span>
          </div>
        )}
        <p className="text-[11px] leading-relaxed text-slate-400">
          {analysis.disclaimerNote}
        </p>
      </div>
    </div>
  );
}
