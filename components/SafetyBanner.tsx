"use client";

import { HeartHandshake, PhoneCall, ShieldAlert } from "lucide-react";
import type { CueWiseResponse } from "@/lib/schemas";

interface SafetyBannerProps {
  guidance: CueWiseResponse["safetyGuidance"];
  disclaimerNote?: string;
}

const DEFAULT_RESOURCES = [
  {
    name: "National Domestic Violence Hotline (US)",
    contact: "1-800-799-7233 · Text START to 88788",
    description: "24/7 confidential support, safety planning, and local referrals.",
  },
  {
    name: "988 Suicide & Crisis Lifeline (US & Canada)",
    contact: "Call or text 988",
    description: "Free, confidential 24/7 support for emotional distress or crisis.",
  },
  {
    name: "International Helplines",
    contact: "findahelpline.com",
    description: "Verified free, confidential support services worldwide.",
  },
];

export function SafetyBanner({ guidance, disclaimerNote }: SafetyBannerProps) {
  const headline =
    guidance?.headline || "Your safety and well-being come first";
  const body =
    guidance?.guidance ||
    "Some details you shared point toward potential coercion, intimidation, abuse, or acute distress. Standard dating analysis has been paused so you can focus on staying safe and getting grounded human support.";
  const resources =
    guidance?.resources && guidance.resources.length > 0
      ? guidance.resources
      : DEFAULT_RESOURCES;

  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50/90 p-4 sm:p-5 text-slate-800 shadow-sm space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
          <ShieldAlert className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
            Safety &amp; Support
          </p>
          <h3 className="text-base font-semibold text-slate-900">{headline}</h3>
          <p className="text-sm leading-relaxed text-slate-700">{body}</p>
        </div>
      </div>

      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600">
          <HeartHandshake className="h-4 w-4 text-rose-600" />
          <span>Support Resources</span>
        </div>
        <div className="grid gap-2.5">
          {resources.map((res, idx) => (
            <div
              key={`${res.name}-${idx}`}
              className="rounded-xl border border-rose-200/80 bg-white p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  {res.name}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-medium text-rose-800">
                  <PhoneCall className="h-3 w-3" />
                  {res.contact}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                {res.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      {disclaimerNote && (
        <p className="border-t border-rose-200/70 pt-2.5 text-[11px] leading-relaxed text-slate-500">
          {disclaimerNote}
        </p>
      )}
    </div>
  );
}
