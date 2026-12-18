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

interface ChatInterfaceProps {
  profile: ProfileSummary;
  messages: ChatMessageItem[];
  rateLimit: DailyRateLimit | null;
  groqConfigured?: boolean;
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
  const mediaRecorderSupported = useSyncExternalStore(
    () => () => {},
    () =>
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined",
    () => false
  );
  const voiceSupported = mediaRecorderSupported || speechSupported;

  const [voiceModeOpen, setVoiceModeOpen] = useState(false);
  const [voiceEngine, setVoiceEngine] = useState<"groq" | "speech">("groq");
  const [forceSpeechFallback, setForceSpeechFallback] = useState(false);
  const [speechLang, setSpeechLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [voiceFinalText, setVoiceFinalText] = useState("");
  const [voiceInterimText, setVoiceInterimText] = useState("");
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);
  const mediaMimeTypeRef = useRef<string>("audio/webm");
  const bottomRef = useRef<HTMLDivElement>(null);

  const releaseMediaTracks = () => {
    mediaStreamRef.current?.getTracks().forEach((track) => track.stop());
    mediaStreamRef.current = null;
  };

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
    if (!listening) return;
    const id = window.setInterval(() => {
      setRecordingSeconds((prev) => {
        const next = prev + 1;
        if (next >= 60 && voiceEngine === "groq") {
          try {
            if (mediaRecorderRef.current?.state === "recording") {
              mediaRecorderRef.current.stop();
            }
          } catch {
            // Ignore
          }
          setListening(false);
          return 60;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [listening, voiceEngine]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, sending]);

  const formatDuration = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const stopSpeechRecognition = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop errors if already ended
    }
    setListening(false);
  };

  const startSpeechFallback = (lang: "en-IN" | "hi-IN") => {
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setError("Voice input works in Chrome, Edge, and Safari.");
      setVoiceModeOpen(false);
      return;
    }

    setVoiceEngine("speech");
    setVoiceModeOpen(true);

    const recognition = new SpeechRec();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = lang;

    recognition.onresult = (event) => {
      let finalStr = "";
      let interimStr = "";
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? "";
        if (res.isFinal) {
          finalStr += text + " ";
        } else {
          interimStr += text;
        }
      }
      setVoiceFinalText(finalStr.trim());
      setVoiceInterimText(interimStr.trim());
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
        setVoiceModeOpen(false);
      }
    };
    recognition.onend = () => {
      setListening(false);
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

  const handleUseVoiceText = async () => {
    if (transcribing) return;

    if (voiceEngine === "speech") {
      stopSpeechRecognition();
      const combined = `${voiceFinalText} ${voiceInterimText}`
        .replace(/\s+/g, " ")
        .trim();

      setVoiceModeOpen(false);
      setVoiceFinalText("");
      setVoiceInterimText("");
      setRecordingSeconds(0);

      if (combined) {
        setInput((prev) => (prev ? `${prev.trimEnd()} ${combined}` : combined));
      }

      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
      return;
    }

    setListening(false);
    setTranscribing(true);
    setError(null);

    try {
      const audioBlob = await stopMediaRecorderAndGetBlob();
      mediaRecorderRef.current = null;
      mediaChunksRef.current = [];

      if (!audioBlob || audioBlob.size === 0) {
        setVoiceModeOpen(false);
        setRecordingSeconds(0);
        return;
      }

      const ext = audioBlob.type.includes("mp4")
        ? "mp4"
        : audioBlob.type.includes("ogg")
          ? "ogg"
          : "webm";
      const formData = new FormData();
      formData.append("audio", audioBlob, `voice-vent.${ext}`);
      formData.append("durationSeconds", String(recordingSeconds));

      const response = await fetch("/api/transcribe", {
        method: "POST",
        body: formData,
      });

      if (response.status === 401) {
        setVoiceModeOpen(false);
        onUnauthorized();
        return;
      }

      const data = await response.json();
      if (data.fallback) {
        setForceSpeechFallback(true);
        setRecordingSeconds(0);
        setVoiceFinalText("");
        setVoiceInterimText("");
        if (speechSupported) {
          startSpeechFallback(speechLang);
        } else {
          setVoiceModeOpen(false);
          setError(
            "Hinglish cloud transcription is unconfigured and browser voice input works in Chrome, Edge, and Safari."
          );
        }
        return;
      }

      if (!response.ok) {
        throw new Error(data.error || "Could not transcribe voice note.");
      }

      const transcript =
        typeof data.transcript === "string"
          ? data.transcript.replace(/\s+/g, " ").trim()
          : "";

      setVoiceModeOpen(false);
      setRecordingSeconds(0);

      if (transcript) {
        setInput((prev) =>
          prev ? `${prev.trimEnd()} ${transcript}` : transcript
        );
      }

      requestAnimationFrame(() => {
        textareaRef.current?.focus();
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to transcribe voice note."
      );
      setVoiceModeOpen(false);
      setRecordingSeconds(0);
    } finally {
      setTranscribing(false);
    }
  };

  const handleCancelVoice = () => {
    stopSpeechRecognition();
    try {
      if (mediaRecorderRef.current?.state === "recording") {
        mediaRecorderRef.current.onstop = null;
        mediaRecorderRef.current.stop();
      }
    } catch {
      // Ignore stop errors
    }
    mediaRecorderRef.current = null;
    mediaChunksRef.current = [];
    releaseMediaTracks();
    setVoiceModeOpen(false);
    setTranscribing(false);
    setVoiceFinalText("");
    setVoiceInterimText("");
    setRecordingSeconds(0);
  };

  const handleSpeechLangChange = (nextLang: "en-IN" | "hi-IN") => {
    setSpeechLang(nextLang);
    if (voiceEngine === "speech" && listening) {
      stopSpeechRecognition();
      requestAnimationFrame(() => {
        startSpeechFallback(nextLang);
      });
    }
  };

  const toggleVoiceInput = async () => {
    if (transcribing) return;

    if (listening) {
      if (voiceEngine === "speech") {
        stopSpeechRecognition();
      } else {
        try {
          if (mediaRecorderRef.current?.state === "recording") {
            mediaRecorderRef.current.stop();
          }
        } catch {
          // Ignore
        }
        releaseMediaTracks();
        setListening(false);
      }
      return;
    }

    if (!voiceSupported) {
      setError("Voice input works in Chrome, Edge, and Safari.");
      return;
    }

    setError(null);
    setVoiceFinalText("");
    setVoiceInterimText("");
    setRecordingSeconds(0);

    const shouldUseGroq =
      groqConfigured && !forceSpeechFallback && mediaRecorderSupported;

    if (!shouldUseGroq) {
      startSpeechFallback(speechLang);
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
          startSpeechFallback(speechLang);
        } else {
          setVoiceModeOpen(false);
          setError("Could not record audio from your microphone.");
        }
      };

      recorder.start(250);
      setVoiceEngine("groq");
      setVoiceModeOpen(true);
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
        startSpeechFallback(speechLang);
      } else {
        setError("Voice input works in Chrome, Edge, and Safari.");
      }
    }
  };

  const handleSend = async () => {
    const trimmed = input.trim();
    if ((!trimmed && !imageDataUri) || sending) return;

    if (voiceModeOpen || listening) {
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
                    messageId={msg.id}
                    onUnauthorized={onUnauthorized}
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

        {voiceModeOpen && (
          <div className="mb-2.5 rounded-2xl border border-rose-200 bg-rose-50/85 p-3 shadow-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  {listening && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                      listening ? "bg-rose-600" : "bg-rose-400"
                    }`}
                  />
                </span>
                <span className="text-xs font-semibold text-[#2A161F]">
                  {transcribing
                    ? "Transcribing..."
                    : listening
                      ? "Listening — talk it out"
                      : recordingSeconds >= 60
                        ? "60s limit reached"
                        : "Voice note paused"}
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-medium tabular-nums text-rose-700 border border-rose-200/80">
                  {formatDuration(recordingSeconds)}
                </span>

                {voiceEngine === "speech" && (
                  <div
                    role="group"
                    aria-label="Voice recognition language"
                    className="inline-flex rounded-full border border-rose-200 bg-white p-0.5 text-[10px] font-semibold"
                  >
                    {(["en-IN", "hi-IN"] as const).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => handleSpeechLangChange(lang)}
                        className={`rounded-full px-2 py-0.5 transition-colors ${
                          speechLang === lang
                            ? "bg-rose-600 text-white"
                            : "text-[#735562] hover:text-[#2A161F]"
                        }`}
                      >
                        {lang.toUpperCase()}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCancelVoice}
                  disabled={transcribing}
                  className="rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-[#735562] hover:bg-rose-50 hover:text-[#2A161F] disabled:opacity-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleUseVoiceText}
                  disabled={transcribing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-rose-500 to-pink-600 px-3 py-1 text-xs font-semibold text-white hover:from-rose-600 hover:to-pink-700 disabled:opacity-60 transition-all"
                >
                  {transcribing && <Loader2 className="h-3 w-3 animate-spin" />}
                  <span>{transcribing ? "Transcribing..." : "Use text"}</span>
                </button>
              </div>
            </div>

            <div className="max-h-24 overflow-y-auto rounded-xl border border-rose-100 bg-white/90 px-3 py-2 text-xs leading-relaxed text-[#2A161F]">
              {transcribing ? (
                <p className="italic text-[#735562]">
                  Transcribing naturally in Hinglish / English...
                </p>
              ) : voiceEngine === "groq" ? (
                <p className="text-[#735562]">
                  Speak naturally in Hinglish or English (up to 60s). Tap{" "}
                  <span className="font-semibold text-[#2A161F]">Use text</span>{" "}
                  when done.
                </p>
              ) : voiceFinalText || voiceInterimText ? (
                <p>
                  <span>{voiceFinalText}</span>
                  {voiceInterimText && (
                    <span className="italic text-[#735562]">
                      {voiceFinalText ? " " : ""}
                      {voiceInterimText}
                    </span>
                  )}
                </p>
              ) : (
                <p className="italic text-[#735562]">
                  Speak freely — your words will appear here live...
                </p>
              )}
            </div>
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
            disabled={!voiceSupported || sending || transcribing}
            title={
              voiceSupported
                ? listening
                  ? "Pause voice recording"
                  : "Talk it out in Hinglish or English"
                : "Voice input works in Chrome, Edge, and Safari"
            }
            aria-label="Voice input"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              listening
                ? "border-rose-400 bg-rose-100 text-rose-700 animate-pulse"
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
