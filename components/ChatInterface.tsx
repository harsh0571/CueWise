"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  ArrowUp,
  Image as ImageIcon,
  Loader2,
  Mic,
  Square,
  X,
} from "lucide-react";
import { prepareMultipleScreenshots } from "@/lib/imageUtils";
import { STAGE_LABELS } from "@/lib/schemas";
import type {
  ChatMessageItem,
  DailyRateLimit,
  ProfileSummary,
} from "@/lib/types";
import { CueAnalysisCard } from "./CueAnalysisCard";
import {
  ScreenshotAttachButton,
  ScreenshotThumbnailStrip,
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

interface SpeechRecognitionErrorEventLike {
  error?: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

interface SessionImageEntry {
  images: string[];
  userText: string;
  swapped: boolean;
}

interface ChatInterfaceProps {
  profile: ProfileSummary;
  messages: ChatMessageItem[];
  rateLimit: DailyRateLimit | null;
  groqConfigured?: boolean;
  initialDraft?: string;
  sessionImagesByAssistantId?: Record<string, SessionImageEntry>;
  onDraftConsumed?: () => void;
  onRateLimitUpdate: (rateLimit: DailyRateLimit) => void;
  onUnauthorized: () => void;
  onMessageSent: (payload: {
    userMessage: ChatMessageItem;
    assistantMessage: ChatMessageItem;
    cueAdded: boolean;
    rateLimit?: DailyRateLimit;
    sentImages?: string[];
    sentText?: string;
    swapped?: boolean;
  }) => void;
}

interface StarterChip {
  id: string;
  label: string;
  prefill?: string;
  action?: "screenshot";
}

const STARTER_CHIPS: StarterChip[] = [
  {
    id: "decode-screenshots",
    label: "Decode chat screenshots",
    action: "screenshot",
  },
  {
    id: "should-i-text-back",
    label: "Should I text back?",
    prefill:
      "I'm thinking of sending this reply — should I send it, tweak it, or hold off? ",
  },
  {
    id: "check-mixed-signals",
    label: "Check mixed signals",
    prefill: "Something feels mixed right now — here's what happened: ",
  },
];

function getSupportedAudioMimeType(): string | undefined {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof MediaRecorder.isTypeSupported !== "function"
  ) {
    return undefined;
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type));
}

export function ChatInterface({
  profile,
  messages,
  rateLimit,
  groqConfigured = true,
  initialDraft,
  sessionImagesByAssistantId = {},
  onDraftConsumed,
  onRateLimitUpdate,
  onUnauthorized,
  onMessageSent,
}: ChatInterfaceProps) {
  const [input, setInput] = useState(() => initialDraft ?? "");
  const [images, setImages] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [swappingMsgId, setSwappingMsgId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const screenshotInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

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
  const mediaRecorderSupported = useSyncExternalStore(
    () => () => {},
    () =>
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined",
    () => false
  );
  const voiceSupported = mediaRecorderSupported || speechSupported;

  const [voiceEngine, setVoiceEngine] = useState<"groq" | "speech">("groq");
  const [forceSpeechFallback, setForceSpeechFallback] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const speechTranscriptRef = useRef<string>("");
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const mediaMimeTypeRef = useRef<string>("audio/webm");

  const releaseMediaTracks = () => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

  // Auto-resize textarea cleanly up to 160px
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore cleanup errors
      }
      try {
        if (mediaRecorderRef.current?.state === "recording") {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // Ignore cleanup errors
      }
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const formatDuration = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const appendTranscriptToInput = (text: string) => {
    const cleaned = text.replace(/\s+/g, " ").trim();
    if (!cleaned) return;
    setInput((prev) => (prev ? `${prev.trimEnd()} ${cleaned}` : cleaned));
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const stopSpeechRecognition = (): string => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    setListening(false);
    const collected = speechTranscriptRef.current;
    speechTranscriptRef.current = "";
    return collected;
  };

  const startSpeechFallback = () => {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Voice input works in Chrome, Edge, and Safari.");
      return;
    }

    setVoiceEngine("speech");
    speechTranscriptRef.current = "";

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN";

    recognition.onresult = (event) => {
      let combined = "";
      for (let i = 0; i < event.results.length; i++) {
        combined += (event.results[i]?.[0]?.transcript ?? "") + " ";
      }
      speechTranscriptRef.current = combined.trim();
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        setError(
          "Microphone access was blocked. Allow microphone permission in your browser to use voice input."
        );
      }
    };

    recognition.onend = () => {
      setListening(false);
      const leftover = speechTranscriptRef.current;
      if (leftover) {
        speechTranscriptRef.current = "";
        appendTranscriptToInput(leftover);
      }
    };

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const stopMediaRecorderAndGetBlob = async (): Promise<Blob | null> => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) {
      releaseMediaTracks();
      return null;
    }

    if (recorder.state === "inactive") {
      releaseMediaTracks();
      if (mediaChunksRef.current.length === 0) return null;
      return new Blob(mediaChunksRef.current, {
        type: mediaMimeTypeRef.current || "audio/webm",
      });
    }

    return new Promise((resolve) => {
      recorder.onstop = () => {
        releaseMediaTracks();
        if (mediaChunksRef.current.length === 0) {
          resolve(null);
          return;
        }
        resolve(
          new Blob(mediaChunksRef.current, {
            type: mediaMimeTypeRef.current || recorder.mimeType || "audio/webm",
          })
        );
      };
      try {
        recorder.stop();
      } catch {
        releaseMediaTracks();
        resolve(null);
      }
    });
  };

  const handleStopAndTranscribe = async () => {
    if (transcribing) return;

    if (voiceEngine === "speech") {
      const text = stopSpeechRecognition();
      setRecordingSeconds(0);
      appendTranscriptToInput(text);
      return;
    }

    const durationAtStop = recordingSeconds;
    setListening(false);
    setTranscribing(true);
    setError(null);

    try {
      const audioBlob = await stopMediaRecorderAndGetBlob();
      mediaRecorderRef.current = null;
      mediaChunksRef.current = [];
      setRecordingSeconds(0);

      if (!audioBlob || audioBlob.size === 0) {
        return;
      }

      const ext = audioBlob.type.includes("mp4")
        ? "mp4"
        : audioBlob.type.includes("ogg")
          ? "ogg"
          : "webm";
      const formData = new FormData();
      formData.append("audio", audioBlob, `voice-note.${ext}`);
      formData.append("durationSeconds", String(durationAtStop));

      const response = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      if (response.status === 401) {
        onUnauthorized();
        return;
      }

      const data = await response.json();
      if (data.fallback) {
        setForceSpeechFallback(true);
        if (speechSupported) {
          startSpeechFallback();
        } else {
          setError(
            "Cloud transcription is unconfigured and browser voice input works in Chrome, Edge, and Safari."
          );
        }
        return;
      }

      if (!response.ok) {
        throw new Error(data.error || "Could not transcribe voice note.");
      }

      if (typeof data.transcript === "string") {
        appendTranscriptToInput(data.transcript);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to transcribe voice note."
      );
    } finally {
      setTranscribing(false);
    }
  };

  useEffect(() => {
    if (!listening) return;
    const id = window.setInterval(() => {
      setRecordingSeconds((prev) => {
        const next = prev + 1;
        if (next >= 60 && voiceEngine === "groq") {
          void handleStopAndTranscribe();
          return 60;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening, voiceEngine]);

  const handleCancelVoice = () => {
    speechTranscriptRef.current = "";
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore
    }
    try {
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      }
    } catch {
      // Ignore
    }
    mediaRecorderRef.current = null;
    mediaChunksRef.current = [];
    releaseMediaTracks();
    setListening(false);
    setTranscribing(false);
    setRecordingSeconds(0);
  };

  const handleMicClick = async () => {
    if (transcribing) return;

    if (listening) {
      await handleStopAndTranscribe();
      return;
    }

    if (!voiceSupported) {
      setError("Voice input works in Chrome, Edge, and Safari.");
      return;
    }

    setError(null);
    setRecordingSeconds(0);

    const shouldUseGroq =
      groqConfigured && !forceSpeechFallback && mediaRecorderSupported;

    if (!shouldUseGroq) {
      startSpeechFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      mediaChunksRef.current = [];
      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      mediaMimeTypeRef.current = mimeType || recorder.mimeType || "audio/webm";

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          mediaChunksRef.current.push(event.data);
        }
      };

      recorder.onerror = () => {
        releaseMediaTracks();
        setListening(false);
        if (speechSupported) {
          setForceSpeechFallback(true);
          startSpeechFallback();
        } else {
          setError("Could not record audio from your microphone.");
        }
      };

      recorder.start(250);
      setVoiceEngine("groq");
      setListening(true);
    } catch (err) {
      releaseMediaTracks();
      if (
        err instanceof DOMException &&
        (err.name === "NotAllowedError" || err.name === "PermissionDeniedError")
      ) {
        setError(
          "Microphone access was blocked. Allow microphone permission in your browser to use voice input."
        );
        return;
      }

      if (speechSupported) {
        setForceSpeechFallback(true);
        startSpeechFallback();
      } else {
        setError("Voice input works in Chrome, Edge, and Safari.");
      }
    }
  };

  const handleIncomingFiles = async (files: File[]) => {
    if (files.length === 0) return;
    const { added, error: prepError } = await prepareMultipleScreenshots(
      files,
      images.length
    );
    if (added.length > 0) {
      setImages((prev) => [...prev, ...added]);
    }
    setError(prepError);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;

    const pastedImages: File[] = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) pastedImages.push(file);
      }
    }

    if (pastedImages.length > 0) {
      e.preventDefault();
      void handleIncomingFiles(pastedImages);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!sending) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (sending) return;
    const files = Array.from(e.dataTransfer?.files ?? []);
    if (files.some((f) => f.type.startsWith("image/"))) {
      void handleIncomingFiles(files);
    }
  };

  const submitChatRequest = async ({
    text,
    attachedImages,
    swapSenderReceiver = false,
    clearComposer = true,
  }: {
    text: string;
    attachedImages: string[];
    swapSenderReceiver?: boolean;
    clearComposer?: boolean;
  }) => {
    const trimmed = text.trim();
    if ((!trimmed && attachedImages.length === 0) || sending) return;

    if (clearComposer && listening) {
      handleCancelVoice();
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
          images: attachedImages.length > 0 ? attachedImages : undefined,
          persistImage: false,
          swapSenderReceiver,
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

      if (clearComposer) {
        setInput("");
        setImages([]);
        onDraftConsumed?.();
      }

      onMessageSent({
        userMessage: data.userMessage,
        assistantMessage: data.assistantMessage,
        cueAdded: Boolean(data.extractedCue),
        rateLimit: data.rateLimit,
        sentImages: attachedImages,
        sentText: trimmed,
        swapped: swapSenderReceiver,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong sending your message."
      );
    } finally {
      setSending(false);
    }
  };

  const handleSend = () => {
    void submitChatRequest({
      text: input,
      attachedImages: images,
      swapSenderReceiver: false,
      clearComposer: true,
    });
  };

  const handleSwapAndReanalyze = async (
    assistantMsgId: string,
    precedingUserMsg: ChatMessageItem | undefined
  ) => {
    if (sending || swappingMsgId) return;

    const sessionEntry = sessionImagesByAssistantId[assistantMsgId];
    const fallbackImages =
      sessionEntry?.images ??
      precedingUserMsg?.imageDataUris ??
      (precedingUserMsg?.imageDataUri ? [precedingUserMsg.imageDataUri] : []);

    if (fallbackImages.length === 0) {
      setError(
        "Screenshots aren't stored after a page refresh for privacy — re-attach the screenshot(s) below to re-analyze."
      );
      return;
    }

    const nextSwapped = !(sessionEntry?.swapped ?? false);
    const originalText =
      sessionEntry?.userText ??
      (precedingUserMsg &&
      !precedingUserMsg.content.startsWith("[Uploaded ")
        ? precedingUserMsg.content
        : "");

    setSwappingMsgId(assistantMsgId);
    try {
      await submitChatRequest({
        text:
          originalText ||
          "Re-analyzing the attached screenshot(s) with swapped sender/receiver roles.",
        attachedImages: fallbackImages,
        swapSenderReceiver: nextSwapped,
        clearComposer: false,
      });
    } finally {
      setSwappingMsgId(null);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleStarterChip = (chip: StarterChip) => {
    if (chip.action === "screenshot") {
      screenshotInputRef.current?.click();
      return;
    }
    if (chip.prefill) {
      setInput(chip.prefill);
      requestAnimationFrame(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          const len = chip.prefill!.length;
          el.setSelectionRange(len, len);
        }
      });
    }
  };

  const canSend =
    !sending &&
    !transcribing &&
    rateLimit?.remaining !== 0 &&
    (Boolean(input.trim()) || images.length > 0);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Scrollable Conversation Canvas */}
      <div className="flex-1 overflow-y-auto py-5 space-y-5">
        {messages.length === 0 ? (
          <div className="flex min-h-[55vh] flex-col items-center justify-center text-center px-2">
            <div className="max-w-md space-y-5">
              <div className="space-y-1.5">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-stone-900">
                  What&apos;s going on with {profile.nickname}?
                </h2>
                <p className="text-xs sm:text-sm text-stone-500">
                  {STAGE_LABELS[profile.stage]} · Paste up to 5 screenshots,
                  record a voice note, or type what happened.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {STARTER_CHIPS.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => handleStarterChip(chip)}
                    disabled={sending}
                    className="inline-flex h-9 items-center rounded-xl border border-stone-200 bg-white px-3.5 text-xs font-medium text-stone-700 hover:border-stone-300 hover:bg-stone-50 disabled:opacity-50 transition-colors"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          messages.map((msg, index) => {
            if (msg.role === "USER") {
              const userImages =
                msg.imageDataUris && msg.imageDataUris.length > 0
                  ? msg.imageDataUris
                  : msg.imageDataUri
                    ? [msg.imageDataUri]
                    : [];

              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] sm:max-w-[78%] rounded-2xl rounded-br-md bg-stone-900 px-4 py-3 text-sm text-white space-y-2.5">
                    {userImages.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {userImages.map((uri, imgIdx) => (
                          <div
                            key={imgIdx}
                            className="relative overflow-hidden rounded-xl border border-white/15"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={uri}
                              alt={`Screenshot ${imgIdx + 1}`}
                              className="max-h-44 w-auto object-contain"
                            />
                            {userImages.length > 1 && (
                              <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                {imgIdx + 1}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      msg.hasImage && (
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] text-stone-200">
                          <ImageIcon className="h-3.5 w-3.5" />
                          <span>
                            {msg.imageCount && msg.imageCount > 1
                              ? `${msg.imageCount} screenshots analyzed · not stored`
                              : "Screenshot analyzed · not stored"}
                          </span>
                        </span>
                      )
                    )}
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {msg.content}
                    </p>
                  </div>
                </div>
              );
            }

            const precedingUserMsg =
              index > 0 && messages[index - 1]?.role === "USER"
                ? messages[index - 1]
                : undefined;

            const isScreenshotResponse = Boolean(
              sessionImagesByAssistantId[msg.id] ||
                precedingUserMsg?.hasImage ||
                msg.analysis?.perspectiveNote
            );

            if (msg.analysis) {
              return (
                <div key={msg.id} className="w-full">
                  <CueAnalysisCard
                    analysis={msg.analysis}
                    messageId={msg.id}
                    hasScreenshots={isScreenshotResponse}
                    isSwappedPerspective={Boolean(
                      sessionImagesByAssistantId[msg.id]?.swapped
                    )}
                    swapping={swappingMsgId === msg.id}
                    onSwapPerspective={() =>
                      void handleSwapAndReanalyze(msg.id, precedingUserMsg)
                    }
                    onUnauthorized={onUnauthorized}
                    onUseClarifyingPrompt={(prefix) => {
                      setInput(prefix);
                      requestAnimationFrame(() => textareaRef.current?.focus());
                    }}
                  />
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className="max-w-[90%] text-sm leading-relaxed text-stone-800"
              >
                {msg.content}
              </div>
            );
          })
        )}

        {sending && (
          <div className="flex items-center gap-2.5 text-sm text-stone-500 px-1">
            <Loader2 className="h-4 w-4 animate-spin text-rose-700" />
            <span>Reading signals...</span>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Production-Grade Floating Composer */}
      <div className="shrink-0 bg-[#FAF9F7] pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {error && (
          <div className="mb-2 flex items-start justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="rounded p-0.5 text-red-600 hover:bg-red-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-2xl border bg-white shadow-sm transition-colors ${
            isDragging
              ? "border-rose-700 ring-2 ring-rose-500/20"
              : "border-stone-200 focus-within:border-stone-300 focus-within:ring-2 focus-within:ring-rose-500/10"
          }`}
        >
          {/* Numbered Multi-Image Thumbnail Strip Inside Top of Composer */}
          <ScreenshotThumbnailStrip
            images={images}
            onRemove={(idx) =>
              setImages((prev) => prev.filter((_, i) => i !== idx))
            }
          />

          {/* Auto-Expanding Textarea */}
          <textarea
            ref={textareaRef}
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            disabled={sending}
            placeholder={
              listening
                ? "Listening..."
                : transcribing
                  ? "Transcribing voice note..."
                  : `Message about ${profile.nickname}...`
            }
            className="block w-full min-h-[44px] max-h-[160px] resize-none overflow-y-auto bg-transparent px-4 pt-3 pb-1.5 text-sm leading-relaxed text-stone-900 placeholder:text-stone-400 focus:outline-none disabled:opacity-60"
          />

          {/* Minimal 3-Control Bottom Action Bar */}
          <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
            <div className="flex items-center gap-1">
              <ScreenshotAttachButton
                fileInputRef={screenshotInputRef}
                currentCount={images.length}
                onImagesAdded={(added) => {
                  setImages((prev) => [...prev, ...added]);
                }}
                onError={setError}
                disabled={sending}
              />

              {listening ? (
                <div className="flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-2.5 py-1">
                  <span className="h-2 w-2 rounded-full bg-rose-700 animate-pulse" />
                  <span className="text-xs font-medium tabular-nums text-rose-900">
                    {formatDuration(recordingSeconds)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleStopAndTranscribe()}
                    aria-label="Stop recording"
                    title="Stop & transcribe"
                    className="ml-0.5 flex h-6 w-6 items-center justify-center rounded-lg bg-rose-700 text-white hover:bg-rose-800 transition-colors"
                  >
                    <Square className="h-2.5 w-2.5 fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelVoice}
                    aria-label="Cancel recording"
                    title="Discard voice note"
                    className="flex h-6 w-6 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-200/70 hover:text-stone-900 transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleMicClick()}
                  disabled={!voiceSupported || sending || transcribing}
                  title={
                    !voiceSupported
                      ? "Voice input works in Chrome, Edge, and Safari"
                      : transcribing
                        ? "Transcribing..."
                        : "Voice input"
                  }
                  aria-label="Voice input"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 hover:text-stone-900 disabled:opacity-40 transition-colors"
                >
                  {transcribing ? (
                    <Loader2 className="h-[18px] w-[18px] animate-spin text-rose-700" />
                  ) : (
                    <Mic className="h-[18px] w-[18px]" />
                  )}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleSend}
              disabled={!canSend}
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-700 text-white hover:bg-rose-800 disabled:bg-stone-200 disabled:text-stone-400 transition-colors"
            >
              {sending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ArrowUp className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
