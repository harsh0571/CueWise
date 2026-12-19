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
    "Some details you shared point toward coercion, intimidation, abuse, or acute distress. Standard dating analysis is paused so you can focus on staying safe and getting human support.";
  const resources =
    guidance?.resources && guidance.resources.length > 0
      ? guidance.resources
      : DEFAULT_RESOURCES;

  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-200 bg-red-50/70 p-4 sm:p-5 text-stone-900 space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-700">
          <ShieldAlert className="h-4 w-4" />
        </div>
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-red-700">
            Safety &amp; Support
          </p>
          <h3 className="text-sm font-semibold text-stone-900">{headline}</h3>
          <p className="text-sm leading-relaxed text-stone-700">{body}</p>
        </div>
      </div>

      <div className="space-y-2 border-t border-red-200/70 pt-3">
        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-600">
          <HeartHandshake className="h-3.5 w-3.5 text-red-700" />
          <span>Confidential Support</span>
        </div>
        <ul className="space-y-2">
          {resources.map((res, idx) => (
            <li
              key={`${res.name}-${idx}`}
              className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-xs"
            >
              <div>
                <span className="font-semibold text-stone-900">{res.name}</span>
                <span className="text-stone-600"> — {res.description}</span>
              </div>
              <span className="inline-flex w-fit shrink-0 items-center gap-1 rounded-lg bg-white px-2 py-0.5 font-medium text-red-800 border border-red-200/80">
                <PhoneCall className="h-3 w-3" />
                {res.contact}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {disclaimerNote && (
        <p className="text-[11px] leading-relaxed text-stone-500">
          {disclaimerNote}
        </p>
      )}
    </div>
  );
}
