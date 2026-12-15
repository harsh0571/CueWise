"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  Image as ImageIcon,
  Loader2,
  Mic,
  MicOff,
  Send,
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
  onRateLimitUpdate: (rateLimit: DailyRateLimit) => void;
  onUnauthorized: () => void;
  onMessageSent: (payload: {
    userMessage: ChatMessageItem;
    assistantMessage: ChatMessageItem;
    cueAdded: boolean;
    rateLimit?: DailyRateLimit;
  }) => void;
}

const STARTER_PROMPTS = [
  "They canceled plans twice without suggesting another day.",
  "Their replies have felt shorter this week — am I overreading it?",
  "How do I set a calm boundary about last-minute texting?",
];

export function ChatInterface({
  profile,
  messages,
  rateLimit,
  onRateLimitUpdate,
  onUnauthorized,
  onMessageSent,
}: ChatInterfaceProps) {
  const [input, setInput] = useState("");
  const [imageDataUri, setImageDataUri] = useState<string | null>(null);
  const [persistImage, setPersistImage] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <div className="flex flex-col flex-1 min-h-0">
      {/* Scrollable Message Thread */}
      <div className="flex-1 overflow-y-auto px-1 py-4 space-y-4">
        {messages.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
                <Sparkles className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900">
                  Grounded perspective for {profile.nickname}
                </h2>
                <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
                  Stage:{" "}
                  <span className="font-medium text-slate-800">
                    {STAGE_LABELS[profile.stage]}
                  </span>{" "}
                  · Goal:{" "}
                  <span className="font-medium text-slate-800">
                    {GOAL_LABELS[profile.goal]}
                  </span>
                </p>
                <p className="text-xs leading-relaxed text-slate-500">
                  Share what happened, dictate a quick voice note, or upload a
                  chat screenshot. CueWise separates facts from assumptions and
                  tracks recurring patterns over time.
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Try starting with
              </p>
              <div className="flex flex-col gap-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setInput(prompt)}
                    className="rounded-xl border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-left text-xs sm:text-sm text-slate-700 hover:border-teal-300 hover:bg-teal-50/40 transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === "USER") {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-br-md bg-slate-800 px-4 py-3 text-sm text-white shadow-xs space-y-2">
                    {msg.hasImage && (
                      <div className="space-y-1.5">
                        {msg.imageDataUri ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={msg.imageDataUri}
                            alt="Uploaded chat screenshot"
                            className="max-h-52 rounded-xl border border-slate-700 object-contain"
                          />
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-700/80 px-2.5 py-1 text-[11px] text-slate-200">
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
                className="rounded-2xl border border-stone-200 bg-white p-4 text-sm text-slate-700"
              >
                {msg.content}
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-white px-4 py-3.5 text-sm text-slate-600 shadow-xs">
            <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            <span>
              Weighing timeline context, separating facts from assumptions...
            </span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="sticky bottom-0 border-t border-stone-200 bg-[#FAF9F6]/95 pt-3 pb-2 backdrop-blur-sm">
        {error && (
          <div className="mb-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <ScreenshotPreviewBar
          imageDataUri={imageDataUri}
          persistImage={persistImage}
          onImageChange={setImageDataUri}
          onPersistToggle={setPersistImage}
        />

        <div className="flex items-end gap-2">
          <ScreenshotUploadButton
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
                ? "border-rose-300 bg-rose-50 text-rose-700 animate-pulse"
                : "border-stone-200 bg-white text-slate-600 hover:bg-stone-100 hover:text-slate-900 disabled:opacity-40"
            }`}
          >
            {listening ? (
              <MicOff className="h-4 w-4" />
            ) : (
              <Mic className="h-4 w-4" />
            )}
          </button>

          <textarea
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
            className="min-h-[42px] max-h-32 flex-1 resize-none rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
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
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-40 transition-colors"
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </button>
        </div>

        {rateLimit && (
          <div className="mt-1.5 flex items-center justify-between px-1 text-[11px] text-slate-400">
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
