import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  getDatabaseErrorResponse,
  isDatabaseConfigured,
  prisma,
} from "@/lib/prisma";
import { CreateCueSchema } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error: "PostgreSQL DATABASE_URL is not configured.",
        code: "DB_UNAVAILABLE",
        cues: [],
      },
      { status: 503 }
    );
  }

  const profileId = request.nextUrl.searchParams.get("profileId")?.trim();
  if (!profileId) {
    return NextResponse.json(
      { error: "profileId query parameter is required." },
      { status: 400 }
    );
  }

  try {
    const profile = await prisma.profile.findFirst({
      where: { id: profileId, userId: auth.user.id },
      select: { id: true },
    });

    if (!profile) {
      return NextResponse.json(
        { error: "Profile not found.", cues: [] },
        { status: 404 }
      );
    }

    const cues = await prisma.cueEntry.findMany({
      where: { profileId },
      orderBy: { occurredAt: "desc" },
    });

    const counts = { GREEN: 0, YELLOW: 0, RED: 0 };
    const categoryMap = new Map<string, number>();

    for (const cue of cues) {
      if (cue.flagType in counts) {
        counts[cue.flagType as keyof typeof counts] += 1;
      }
      categoryMap.set(cue.category, (categoryMap.get(cue.category) ?? 0) + 1);
    }

    const topCategories = Array.from(categoryMap.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count);

    return NextResponse.json({
      cues,
      summary: {
        total: cues.length,
        counts,
        topCategories,
      },
    });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json({ ...err.body, cues: [] }, { status: err.status });
  }
}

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

  const parsed = CreateCueSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid cue entry." },
      { status: 400 }
    );
  }

  try {
    const profile = await prisma.profile.findFirst({
      where: { id: parsed.data.profileId, userId: auth.user.id },
      select: { id: true },
    });
    if (!profile) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    const cue = await prisma.cueEntry.create({
      data: {
        profileId: parsed.data.profileId,
        summary: parsed.data.summary,
        flagType: parsed.data.flagType,
        category: parsed.data.category,
        occurredAt: parsed.data.occurredAt
          ? new Date(parsed.data.occurredAt)
          : new Date(),
      },
    });

    return NextResponse.json({ cue }, { status: 201 });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
