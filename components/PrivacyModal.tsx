"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  ImageOff,
  Lock,
  ShieldCheck,
  Trash2,
  UserRoundCheck,
  X,
} from "lucide-react";

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
}

const PRIVACY_GUARANTEES = [
  {
    title: "Anonymous by default",
    description:
      "Use nicknames only; no real names or phone numbers required.",
    Icon: UserRoundCheck,
  },
  {
    title: "Strictly isolated accounts",
    description:
      "Every profile, message, and timeline cue is tied only to your login.",
    Icon: Lock,
  },
  {
    title: "Screenshots aren't saved",
    description:
      "Uploaded chat screenshots are analyzed in-flight and discarded afterward.",
    Icon: ImageOff,
  },
  {
    title: "One-click permanent wipe",
    description:
      "Deleting a profile permanently erases all of its messages and timeline entries from the database.",
    Icon: Trash2,
  },
];

export function PrivacyModal({ open, onClose }: PrivacyModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-promise-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-[1px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xl space-y-5 text-stone-900"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-rose-700">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="privacy-promise-title"
                className="text-base font-semibold text-stone-900"
              >
                Dilwise Privacy Promise
              </h2>
              <p className="text-xs text-stone-500">
                Built for calm reflection, not data collection.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy promise"
            className="rounded-xl p-1 text-stone-500 hover:bg-stone-100 hover:text-stone-900 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3">
          {PRIVACY_GUARANTEES.map(({ title, description, Icon }) => (
            <div
              key={title}
              className="flex items-start gap-3 rounded-xl border border-stone-200 bg-[#FAF9F7] p-3"
            >
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white border border-stone-200 text-rose-700">
                <Icon className="h-4 w-4" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs sm:text-sm font-semibold text-stone-900">
                  {title}
                </p>
                <p className="text-xs leading-relaxed text-stone-600">
                  {description}
                </p>
              </div>
            </div>
          ))}
        </div>

        <p className="text-[11px] leading-relaxed text-stone-500">
          Dilwise is a structured reflection tool, not a licensed therapist or
          medical service.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 transition-colors"
        >
          Got it
        </button>
      </div>
    </div>,
    document.body
  );
}

interface PrivacyTriggerProps {
  label?: string;
  className?: string;
  children?: React.ReactNode;
}

export function PrivacyModalTrigger({
  label = "Privacy",
  className,
  children,
}: PrivacyTriggerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={className}
      >
        {children ?? label}
      </button>
      <PrivacyModal open={open} onClose={() => setOpen(false)} />
    </>
  );
}
