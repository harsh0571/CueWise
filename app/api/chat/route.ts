import { NextRequest, NextResponse } from "next/server";
import { APIError } from "openai";
import {
  analyzeBehavioralCue,
  AzureConfigError,
  getAzureConfigStatus,
  summarizeAnalysisForHistory,
} from "@/lib/ai";
import { requireUser } from "@/lib/auth";
import {
  getDatabaseErrorResponse,
  isDatabaseConfigured,
  prisma,
} from "@/lib/prisma";
import {
  getDailyUsageStatus,
  incrementDailyUsageScopes,
  resolveRateLimitScopeKeys,
} from "@/lib/rateLimit";
import {
  ChatRequestSchema,
  getImageDataUriBytes,
  MAX_SCREENSHOT_BYTES,
  validateImageDataUri,
  type RelationshipStageValue,
  type UserGoalValue,
} from "@/lib/schemas";

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "PostgreSQL DATABASE_URL is not configured. Add it to .env and run `npx prisma db push`.",
        code: "DB_UNAVAILABLE",
      },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = ChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid chat request." },
      { status: 400 }
    );
  }

  const {
    profileId,
    message,
    imageDataUri,
    images,
    persistImage,
    swapSenderReceiver,
  } = parsed.data;

  const normalizedImages =
    images && images.length > 0
      ? images
      : imageDataUri
        ? [imageDataUri]
        : [];

  if (!message && normalizedImages.length === 0) {
    return NextResponse.json(
      { error: "Please enter a message, voice note, or chat screenshot." },
      { status: 400 }
    );
  }

  let totalImageBytes = 0;
  for (const img of normalizedImages) {
    const imageError = validateImageDataUri(img);
    if (imageError) {
      return NextResponse.json({ error: imageError }, { status: 400 });
    }
    totalImageBytes += getImageDataUriBytes(img);
  }

  if (totalImageBytes > MAX_SCREENSHOT_BYTES) {
    return NextResponse.json(
      {
        error:
          "Combined screenshots exceed the 4 MB request limit. Please remove or crop an image.",
      },
      { status: 400 }
    );
  }

  const azureStatus = getAzureConfigStatus();
  if (!azureStatus.configured) {
    return NextResponse.json(
      {
        error: `Azure AI Foundry is not configured yet. Missing: ${azureStatus.missing.join(", ")}. Copy .env.example to .env and add your Azure AI Foundry credentials.`,
        code: "AZURE_NOT_CONFIGURED",
        missing: azureStatus.missing,
      },
      { status: 503 }
    );
  }

  try {
    const usage = await getDailyUsageStatus(auth.user.id, request);
    if (usage.used >= usage.limit) {
      return NextResponse.json(
        {
          error: `You've reached your daily limit of ${usage.limit} messages across this account and device. Your quota resets at midnight IST.`,
          code: "RATE_LIMITED",
          rateLimit: {
            limit: usage.limit,
            used: usage.used,
            remaining: 0,
          },
        },
        { status: 429 }
      );
    }

    const profile = await prisma.profile.findFirst({
      where: { id: profileId, userId: auth.user.id },
      include: {
        cues: {
          orderBy: { occurredAt: "desc" },
          take: 15,
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 8,
        },
      },
    });

    if (!profile) {
      return NextResponse.json(
        { error: "Selected relationship profile was not found." },
        { status: 404 }
      );
    }

    const history = [...profile.messages]
      .reverse()
      .map((m) => ({
        role: m.role as "USER" | "ASSISTANT",
        content: m.content,
      }));

    const analysis = await analyzeBehavioralCue({
      profileContext: {
        nickname: profile.nickname,
        stage: profile.stage as RelationshipStageValue,
        goal: profile.goal as UserGoalValue,
        recentCues: profile.cues.map((c) => ({
          summary: c.summary,
          flagType: c.flagType,
          category: c.category,
          occurredAt: c.occurredAt,
        })),
      },
      history,
      userMessage: message,
      images: normalizedImages,
      swapSenderReceiver,
    });

    const fallbackImageText =
      normalizedImages.length > 1
        ? `[Uploaded ${normalizedImages.length} chat screenshots in chronological order]`
        : "[Uploaded chat screenshot for tone & pattern analysis]";
    const userContent = message || fallbackImageText;
    const assistantContent = summarizeAnalysisForHistory(analysis);

    const scopeKeys = resolveRateLimitScopeKeys(auth.user.id, request);

    const result = await prisma.$transaction(async (tx) => {
      const userMsg = await tx.message.create({
        data: {
          profileId,
          role: "USER",
          content: userContent,
          hasImage: normalizedImages.length > 0,
          imageDataUri:
            persistImage && normalizedImages[0] ? normalizedImages[0] : null,
        },
      });

      const assistantMsg = await tx.message.create({
        data: {
          profileId,
          role: "ASSISTANT",
          content: assistantContent,
          analysisJson: JSON.stringify(analysis),
        },
      });

      let createdCue = null;
      const effectiveMode = analysis.safetyTriggered
        ? "SAFETY"
        : (analysis.responseMode ?? "ANALYSIS");
      if (effectiveMode === "ANALYSIS" && analysis.extractedCue) {
        createdCue = await tx.cueEntry.create({
          data: {
            profileId,
            sourceMessageId: assistantMsg.id,
            summary: analysis.extractedCue.summary,
            flagType: analysis.extractedCue.flagType,
            category: analysis.extractedCue.category,
          },
        });
      }

      await tx.profile.update({
        where: { id: profileId },
        data: { updatedAt: new Date() },
      });

      const usedAfter = await incrementDailyUsageScopes(
        tx,
        scopeKeys,
        usage.dateKey
      );

      return { userMsg, assistantMsg, createdCue, usedAfter };
    });

    return NextResponse.json({
      userMessage: {
        id: result.userMsg.id,
        profileId: result.userMsg.profileId,
        role: result.userMsg.role,
        content: result.userMsg.content,
        hasImage: result.userMsg.hasImage,
        imageDataUri: result.userMsg.imageDataUri,
        imageCount: normalizedImages.length,
        analysis: null,
        createdAt: result.userMsg.createdAt,
      },
      assistantMessage: {
        id: result.assistantMsg.id,
        profileId: result.assistantMsg.profileId,
        role: result.assistantMsg.role,
        content: result.assistantMsg.content,
        hasImage: false,
        imageDataUri: null,
        analysis,
        createdAt: result.assistantMsg.createdAt,
      },
      extractedCue: result.createdCue,
      rateLimit: {
        limit: usage.limit,
        used: result.usedAfter,
        remaining: Math.max(0, usage.limit - result.usedAfter),
      },
    });
  } catch (error) {
    if (error instanceof AzureConfigError) {
      return NextResponse.json(
        {
          error: error.message,
          code: "AZURE_NOT_CONFIGURED",
          missing: error.missing,
        },
        { status: 503 }
      );
    }

    if (error instanceof APIError) {
      const status =
        error.status === 401 || error.status === 403
          ? 502
          : error.status === 429
            ? 429
            : 502;
      const hint =
        error.status === 404
          ? " Verify AZURE_OPENAI_ENDPOINT (base URL like https://<resource>.openai.azure.com/ or https://<resource>.cognitiveservices.azure.com/) and ensure AZURE_OPENAI_DEPLOYMENT matches your exact Azure AI Foundry deployment name."
          : "";
      return NextResponse.json(
        {
          error: `Azure AI Foundry request failed (${error.status ?? "API Error"}): ${error.message}.${hint}`,
          code: "AZURE_API_ERROR",
        },
        { status }
      );
    }

    const dbErr = getDatabaseErrorResponse(error);
    if (dbErr.status === 503) {
      return NextResponse.json(dbErr.body, { status: 503 });
    }

    const messageText =
      error instanceof Error ? error.message : "Failed to analyze behavioral cue.";
    return NextResponse.json(
      { error: messageText, code: "CHAT_FAILED" },
      { status: 500 }
    );
  }
}
