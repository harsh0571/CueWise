import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";

const MAX_AUDIO_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DURATION_SECONDS = 60;

const HINGLISH_TRANSCRIBE_PROMPT =
  "Transcribe naturally in Hinglish using English/Latin script (for example: yaar wo kal se reply nahi kar rahi, bas seen pe chhod diya). Keep English words as English and Hindi words in Romanized Hinglish.";

const MIME_TO_EXT: Record<string, string> = {
  "audio/webm": "webm",
  "video/webm": "webm",
  "audio/mp4": "mp4",
  "audio/m4a": "m4a",
  "audio/x-m4a": "m4a",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/aac": "aac",
};

function getBaseMimeType(mime: string): string {
  return mime.split(";")[0]?.trim().toLowerCase() ?? "";
}

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data with an audio file." },
      { status: 400 }
    );
  }

  const audioEntry = formData.get("audio");
  if (!audioEntry || !(audioEntry instanceof Blob)) {
    return NextResponse.json(
      { error: "Audio file is required." },
      { status: 400 }
    );
  }

  if (audioEntry.size === 0) {
    return NextResponse.json(
      { error: "Recorded audio is empty. Please try speaking again." },
      { status: 400 }
    );
  }

  if (audioEntry.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "Audio file exceeds the 5 MB size limit." },
      { status: 400 }
    );
  }

  const durationRaw = formData.get("durationSeconds");
  if (typeof durationRaw === "string" && durationRaw.trim()) {
    const duration = Number.parseFloat(durationRaw);
    if (Number.isFinite(duration) && duration > MAX_DURATION_SECONDS) {
      return NextResponse.json(
        { error: "Voice recording exceeds the 60-second limit." },
        { status: 400 }
      );
    }
  }

  const baseMime = getBaseMimeType(audioEntry.type || "audio/webm");
  const ext = MIME_TO_EXT[baseMime];
  if (!ext) {
    return NextResponse.json(
      {
        error:
          "Unsupported audio format. Please record using WebM, MP4, M4A, MP3, OGG, or WAV.",
      },
      { status: 400 }
    );
  }

  const groqApiKey = process.env.GROQ_API_KEY?.trim();
  if (!groqApiKey) {
    return NextResponse.json({ fallback: true });
  }

  try {
    const fileName =
      audioEntry instanceof File && audioEntry.name
        ? audioEntry.name
        : `voice-vent.${ext}`;

    const upstreamForm = new FormData();
    upstreamForm.append("file", audioEntry, fileName);
    upstreamForm.append("model", "whisper-large-v3-turbo");
    upstreamForm.append("prompt", HINGLISH_TRANSCRIBE_PROMPT);
    upstreamForm.append("response_format", "json");

    const groqResponse = await fetch(
      "https://api.groq.com/openai/v1/audio/transcriptions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${groqApiKey}`,
        },
        body: upstreamForm,
      }
    );

    if (!groqResponse.ok) {
      const errText = await groqResponse.text().catch(() => "");
      return NextResponse.json(
        {
          error: `Voice transcription failed (${groqResponse.status}). ${errText ? "Please try again or use browser voice input." : ""}`.trim(),
          code: "GROQ_TRANSCRIBE_ERROR",
        },
        { status: groqResponse.status === 429 ? 429 : 502 }
      );
    }

    const data = (await groqResponse.json()) as { text?: string };
    const transcript = typeof data.text === "string" ? data.text.trim() : "";

    return NextResponse.json({ transcript });
  } catch {
    return NextResponse.json(
      {
        error: "Could not reach Groq transcription service. Please try again.",
        code: "GROQ_NETWORK_ERROR",
      },
      { status: 502 }
    );
  }
}
