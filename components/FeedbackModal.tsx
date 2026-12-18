"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  MessageSquarePlus,
  Star,
  X,
} from "lucide-react";
import { GENERAL_FEEDBACK_CATEGORIES } from "@/lib/schemas";

interface FeedbackModalProps {
  open: boolean;
  onClose: () => void;
  onUnauthorized?: () => void;
}

export function FeedbackModal({
  open,
  onClose,
  onUnauthorized,
}: FeedbackModalProps) {
  const [rating, setRating] = useState<number>(0);
  const [category, setCategory] = useState<string>("Feature Idea");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !submitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open || typeof document === "undefined") return null;

  const handleClose = () => {
    if (submitting) return;
    setError(null);
    setSubmitted(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = comment.trim();
    if (rating === 0 && !trimmed) {
      setError("Please tap a star rating or write a brief comment.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "GENERAL",
          rating: rating > 0 ? rating : undefined,
          category,
          comment: trimmed || undefined,
        }),
      });

      if (res.status === 401) {
        onUnauthorized?.();
        return;
      }

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not submit feedback.");
      }

      setSubmitted(true);
      setRating(0);
      setComment("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to submit feedback."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-feedback-title"
      onClick={handleClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#2A161F]/40 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-3xl border border-rose-100 bg-white p-5 sm:p-6 shadow-xl space-y-4 text-[#2A161F]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <MessageSquarePlus className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="quick-feedback-title"
                className="text-base font-semibold text-[#2A161F]"
              >
                Share Quick Feedback
              </h2>
              <p className="text-xs text-[#735562]">
                Help shape CueWise while we&apos;re in early access.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close feedback modal"
            className="rounded-lg p-1 text-[#735562] hover:bg-rose-50 hover:text-[#2A161F] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4 py-2 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#2A161F]">
                Thank you for sharing!
              </p>
              <p className="text-xs leading-relaxed text-[#735562]">
                Your feedback has been saved and helps make CueWise calmer and
                more helpful.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-full rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-2.5 text-sm font-semibold text-white hover:from-rose-600 hover:to-pink-700 transition-all"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Optional 1-5 Rating */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#2A161F]">
                How is CueWise feeling so far?{" "}
                <span className="font-normal text-[#735562]">(optional)</span>
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= rating;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star === rating ? 0 : star)}
                      aria-label={`Rate ${star} out of 5`}
                      className={`rounded-xl border p-2 transition-colors ${
                        active
                          ? "border-rose-300 bg-rose-50 text-rose-500"
                          : "border-rose-100 bg-[#FFFBFB] text-rose-200 hover:border-rose-200 hover:text-rose-400"
                      }`}
                    >
                      <Star
                        className="h-4 w-4"
                        fill={active ? "currentColor" : "none"}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Category Pills */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#2A161F]">
                Topic
              </label>
              <div className="flex flex-wrap gap-1.5">
                {GENERAL_FEEDBACK_CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-rose-300 bg-rose-600 text-white"
                          : "border-rose-100 bg-[#FFFBFB] text-[#735562] hover:border-rose-200 hover:bg-rose-50"
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comment */}
            <div className="space-y-1.5">
              <label
                htmlFor="feedback-comment"
                className="block text-xs font-semibold text-[#2A161F]"
              >
                Your thoughts
              </label>
              <textarea
                id="feedback-comment"
                rows={3}
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share an idea, rough edge, or what's working well..."
                className="w-full rounded-xl border border-rose-100 bg-[#FFFBFB] px-3 py-2.5 text-sm text-[#2A161F] placeholder:text-[#735562]/60 focus:border-rose-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-100"
              />
            </div>

            {error && (
              <div className="flex items-start gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
            )}

            <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-[#735562]">
              <Lock className="mt-0.5 h-3 w-3 shrink-0 text-rose-500" />
              <span>
                Only your rating, topic, and note are saved—no chat messages or
                profile names are attached.
              </span>
            </p>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={handleClose}
                disabled={submitting}
                className="rounded-xl border border-rose-100 px-3.5 py-2 text-xs font-medium text-[#735562] hover:bg-rose-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-2 text-xs font-semibold text-white shadow-xs shadow-rose-200/80 hover:from-rose-600 hover:to-pink-700 disabled:opacity-50 transition-all"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{submitting ? "Sending..." : "Send Feedback"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}

interface FeedbackModalTriggerProps {
  onUnauthorized?: () => void;
}

export function FeedbackModalTrigger({
  onUnauthorized,
}: FeedbackModalTriggerProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title="Share quick feedback"
        className="inline-flex items-center gap-1 rounded-full border border-rose-100 bg-white px-2.5 py-1 text-[11px] font-medium text-[#735562] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
      >
        <MessageSquarePlus className="h-3.5 w-3.5 text-rose-500" />
        <span className="hidden sm:inline">Feedback</span>
      </button>
      <FeedbackModal
        open={open}
        onClose={() => setOpen(false)}
        onUnauthorized={onUnauthorized}
      />
    </>
  );
}
