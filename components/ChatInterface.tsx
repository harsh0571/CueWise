"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  MessageSquareText,
  Mic,
  MicOff,
  Scale,
  Send,
  Shield,
  Sparkles,
} from "lucide-react";
import { GOAL_LABELS, STAGE_LABELS } from "@/lib/schemas";
import type {
  ChatMessageItem,
  DailyRateLimit,
  ProfileSummary,
} from "@/lib/types";
import { CueAnalysisCard } from "./CueAnalysisCard";
import {
  ScreenshotPreviewBar,
  ScreenshotUploadButton,
} from "./ScreenshotUpload";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface ChatInterfaceProps {
  profile: ProfileSummary;
  messages: ChatMessageItem[];
  rateLimit: DailyRateLimit | null;
  initialDraft?: string;
  onDraftConsumed?: () => void;
  onRateLimitUpdate: (rateLimit: DailyRateLimit) => void;
  onUnauthorized: () => void;
  onMessageSent: (payload: {
    userMessage: ChatMessageItem;
    assistantMessage: ChatMessageItem;
    cueAdded: boolean;
    rateLimit?: DailyRateLimit;
  }) => void;
}

interface QuickActionPrompt {
  id: string;
  label: string;
  prefill?: string;
  action?: "screenshot";
  Icon: typeof MessageSquareText;
}

const MIDNIGHT_MOMENT_PROMPTS: QuickActionPrompt[] = [
  {
    id: "send-text",
    label: "Should I send this text?",
    prefill:
      "I'm thinking of sending this message — can you check the tone and tell me if it's clear and respectful? ",
    Icon: MessageSquareText,
  },
  {
    id: "overreacting",
    label: "Am I overreacting?",
    prefill:
      "Something just happened and I'm spiraling a bit — help me separate facts from assumptions: ",
    Icon: Scale,
  },
  {
    id: "boundary",
    label: "Set a boundary calmly",
    prefill:
      "I need to set a clear boundary without sounding aggressive or overly apologetic. Here's the situation: ",
    Icon: Shield,
  },
  {
    id: "screenshot",
    label: "Decode a screenshot",
    action: "screenshot",
    Icon: ImagePlus,
  },
];

export function ChatInterface({
  profile,
  messages,
  rateLimit,
  initialDraft,
  onDraftConsumed,
  onRateLimitUpdate,
  onUnauthorized,
  onMessageSent,
}: ChatInterfaceProps) {
  const [input, setInput] = useState(() => initialDraft ?? "");
  const [imageDataUri, setImageDataUri] = useState<string | null>(null);
  const [persistImage, setPersistImage] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showQuickPrompts, setShowQuickPrompts] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const screenshotInputRef = useRef<HTMLInputElement>(null);

  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => {
      const w = window as unknown as {
        SpeechRecognition?: SpeechRecognitionConstructor;
        webkitSpeechRecognition?: SpeechRecognitionConstructor;
      };
      return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
    },
    () => false
  );
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Voice input is not supported in this browser.");
      return;
    }

    setError(null);
    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal && res[0]?.transcript) {
          transcript += res[0].transcript + " ";
        }
      }
      if (transcript.trim()) {
        setInput((prev) =>
          prev ? `${prev.trimEnd()} ${transcript.trim()}` : transcript.trim()
        );
      }
    };

    recognition.onerror = () => {
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if ((!trimmed && !imageDataUri) || sending) return;

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
    }

    setSending(true);
    setError(null);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId: profile.id,
          message: trimmed,
          imageDataUri: imageDataUri ?? undefined,
          persistImage,
        }),
      });

      const data = await response.json();
      if (response.status === 401) {
        onUnauthorized();
        return;
      }
      if (response.status === 429 && data.rateLimit) {
        onRateLimitUpdate(data.rateLimit as DailyRateLimit);
        throw new Error(
          data.error || "Daily message limit reached. Please try again tomorrow."
        );
      }
      if (!response.ok) {
        throw new Error(data.error || "Unable to analyze message right now.");
      }

      setInput("");
      setImageDataUri(null);
      setPersistImage(false);
      onDraftConsumed?.();

      onMessageSent({
        userMessage: data.userMessage,
        assistantMessage: data.assistantMessage,
        cueAdded: Boolean(data.extractedCue),
        rateLimit: data.rateLimit,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong sending your message."
      );
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleQuickAction = (item: QuickActionPrompt) => {
    if (item.action === "screenshot") {
      screenshotInputRef.current?.click();
      return;
    }
    if (item.prefill) {
      setInput(item.prefill);
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          const len = item.prefill!.length;
          el.setSelectionRange(len, len);
        }
      });
    }
  };

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Scrollable Message Thread */}
      <div className="flex-1 overflow-y-auto px-1 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="rounded-2xl border border-rose-100 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-[#2A161F]">
                  Grounded perspective for {profile.nickname}
                </h2>
                <p className="text-xs sm:text-sm leading-relaxed text-[#735562]">
                  Stage:{" "}
                  <span className="font-medium text-[#2A161F]">
                    {STAGE_LABELS[profile.stage]}
                  </span>{" "}
                  · Goal:{" "}
                  <span className="font-medium text-[#2A161F]">
                    {GOAL_LABELS[profile.goal]}
                  </span>
                </p>
                <p className="text-xs leading-relaxed text-[#735562]">
                  Share what happened, dictate a quick voice note, or upload a
                  chat screenshot. CueWise separates facts from assumptions and
                  tracks recurring patterns over time.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-600">
                Midnight Moment Quick Actions
              </p>
              <div className="flex flex-wrap gap-2">
                {MIDNIGHT_MOMENT_PROMPTS.map((item) => {
                  const Icon = item.Icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleQuickAction(item)}
                      disabled={sending}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/75 px-3.5 py-2 text-xs font-medium text-rose-800 hover:border-rose-300 hover:bg-rose-100/80 disabled:opacity-50 transition-colors"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === "USER") {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-br-md bg-[#2A161F] px-4 py-3 text-sm text-white shadow-xs space-y-2">
                    {msg.hasImage && (
                      <div className="space-y-1.5">
                        {msg.imageDataUri ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={msg.imageDataUri}
                            alt="Uploaded chat screenshot"
                            className="max-h-52 rounded-xl border border-rose-200/30 object-contain"
                          />
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] text-rose-100">
                            <ImageIcon className="h-3.5 w-3.5" />
                            Screenshot analyzed (not stored)
                          </span>
                        )}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </p>
                  </div>
                </div>
              );
            }

            if (msg.analysis) {
              return (
                <div key={msg.id} className="w-full">
                  <CueAnalysisCard
                    analysis={msg.analysis}
                    onUseClarifyingPrompt={(prefix) => setInput(prefix)}
                  />
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className="rounded-2xl border border-rose-100 bg-white p-4 text-sm text-[#2A161F]"
              >
                {msg.content}
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-rose-100 bg-white px-4 py-3.5 text-sm text-[#735562] shadow-xs">
            <Loader2 className="h-4 w-4 animate-spin text-rose-600" />
            <span>
              Weighing timeline context, separating facts from assumptions...
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="sticky bottom-0 border-t border-rose-100 bg-[#FFFBFB]/95 pt-3 pb-2 backdrop-blur-sm">
        {error && (
          <div className="mb-2 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <ScreenshotPreviewBar
          imageDataUri={imageDataUri}
          persistImage={persistImage}
          onImageChange={setImageDataUri}
          onPersistToggle={setPersistImage}
        />

        {messages.length > 0 && (
          <div className="mb-2 space-y-2">
            <button
              type="button"
              onClick={() => setShowQuickPrompts((prev) => !prev)}
              aria-expanded={showQuickPrompts}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-100 bg-white px-2.5 py-1 text-[11px] font-medium text-[#735562] hover:border-rose-200 hover:text-rose-700 transition-colors"
            >
              <Sparkles className="h-3 w-3 text-rose-500" />
              <span>Quick prompts</span>
              {showQuickPrompts ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>

            {showQuickPrompts && (
              <div className="flex flex-wrap gap-1.5">
                {MIDNIGHT_MOMENT_PROMPTS.map((item) => {
                  const Icon = item.Icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        handleQuickAction(item);
                        setShowQuickPrompts(false);
                      }}
                      disabled={sending}
                      className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50/80 px-3 py-1.5 text-xs font-medium text-rose-800 hover:border-rose-300 hover:bg-rose-100/80 disabled:opacity-50 transition-colors"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-rose-500" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="flex items-end gap-2">
          <ScreenshotUploadButton
            fileInputRef={screenshotInputRef}
            onImageChange={(uri) => {
              setError(null);
              setImageDataUri(uri);
            }}
            onError={setError}
            disabled={sending}
          />

          <button
            type="button"
            onClick={toggleVoiceInput}
            disabled={!speechSupported || sending}
            title={
              speechSupported
                ? listening
                  ? "Stop voice dictation"
                  : "Dictate a voice cue (Web Speech API)"
                : "Voice dictation is unavailable in this browser"
            }
            aria-label="Voice input"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              listening
                ? "border-red-300 bg-red-50 text-red-700 animate-pulse"
                : "border-rose-100 bg-white text-[#735562] hover:bg-rose-50 hover:text-rose-700 disabled:opacity-40"
            }`}
          >
            {listening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending}
            placeholder={
              listening
                ? "Listening... speak clearly"
                : `Describe what happened with ${profile.nickname}...`
            }
            className="min-h-[42px] max-h-32 flex-1 resize-none rounded-xl border border-rose-100 bg-white px-3.5 py-2.5 text-sm text-[#2A161F] placeholder:text-[#735562]/60 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-100"
          />

          <button
            type="button"
            onClick={handleSend}
            disabled={
              sending ||
              rateLimit?.remaining === 0 ||
              (!input.trim() && !imageDataUri)
            }
            aria-label="Send message"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 text-white shadow-xs shadow-rose-200/80 hover:from-rose-600 hover:to-pink-700 disabled:opacity-40 transition-all"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>

        {rateLimit && (
          <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-[#735562]/80">
            <span>Screenshots up to 4 MB · Voice input optional</span>
            <span
              className={
                rateLimit.remaining <= 3
                  ? "font-medium text-amber-700"
                  : undefined
              }
            >
              {rateLimit.remaining} / {rateLimit.limit} daily messages left
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
