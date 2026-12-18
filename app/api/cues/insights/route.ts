import { NextRequest, NextResponse } from "next/server";
import { APIError } from "openai";
import {
  AzureConfigError,
  generatePatternInsight,
  getAzureConfigStatus,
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
  PatternInsightRequestSchema,
  type RelationshipStageValue,
  type UserGoalValue,
} from "@/lib/schemas";

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error: "PostgreSQL DATABASE_URL is not configured.",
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

  const parsed = PatternInsightRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request." },
      { status: 400 }
    );
  }

  const { profileId } = parsed.data;

  const azureStatus = getAzureConfigStatus();
  if (!azureStatus.configured) {
    return NextResponse.json(
      {
        error: `Azure AI Foundry is not configured yet. Missing: ${azureStatus.missing.join(", ")}.`,
        code: "AZURE_NOT_CONFIGURED",
        missing: azureStatus.missing,
      },
      { status: 503 }
    );
  }

  try {
    const profile = await prisma.profile.findFirst({
      where: { id: profileId, userId: auth.user.id },
      select: {
        id: true,
        nickname: true,
        stage: true,
        goal: true,
      },
    });

    if (!profile) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    const usage = await getDailyUsageStatus(auth.user.id, request);
    if (usage.used >= usage.limit) {
      return NextResponse.json(
        {
          error: `Daily AI message limit (${usage.limit}) reached across this account and device. Your quota resets at midnight IST.`,
          code: "RATE_LIMITED",
        },
        { status: 429 }
      );
    }

    const [cues, userMessages] = await Promise.all([
      prisma.cueEntry.findMany({
        where: { profileId },
        orderBy: { occurredAt: "desc" },
        take: 20,
      }),
      prisma.message.findMany({
        where: { profileId, role: "USER" },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { content: true, createdAt: true },
      }),
    ]);

    if (cues.length < 3) {
      return NextResponse.json(
        {
          error: "Log at least 3 behavioral cues to unlock Pattern & Mirror Insights.",
          code: "INSUFFICIENT_CUES",
        },
        { status: 400 }
      );
    }

    const insight = await generatePatternInsight({
      nickname: profile.nickname,
      stage: profile.stage as RelationshipStageValue,
      goal: profile.goal as UserGoalValue,
      cues: cues.map((c) => ({
        summary: c.summary,
        flagType: c.flagType,
        category: c.category,
        occurredAt: c.occurredAt,
      })),
      userMessages,
    });

    const scopeKeys = resolveRateLimitScopeKeys(auth.user.id, request);
    await prisma.$transaction(async (tx) => {
      await incrementDailyUsageScopes(tx, scopeKeys, usage.dateKey);
    });

    return NextResponse.json({
      insight,
      cueCount: cues.length,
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
      return NextResponse.json(
        {
          error: `Azure AI Foundry request failed (${error.status ?? "API Error"}): ${error.message}`,
          code: "AZURE_API_ERROR",
        },
        { status }
      );
    }

    const dbErr = getDatabaseErrorResponse(error);
    if (dbErr.status === 503) {
      return NextResponse.json(dbErr.body, { status: 503 });
    }

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to generate pattern insight.",
        code: "INSIGHT_FAILED",
      },
      { status: 500 }
    );
  }
}
