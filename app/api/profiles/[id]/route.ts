import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDatabaseErrorResponse, isDatabaseConfigured, prisma } from "@/lib/prisma";
import { CueWiseResponseSchema, UpdateProfileSchema } from "@/lib/schemas";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "PostgreSQL DATABASE_URL is not configured.", code: "DB_UNAVAILABLE" },
      { status: 503 }
    );
  }

  const { id } = await context.params;

  try {
    const profile = await prisma.profile.findFirst({
      where: { id, userId: auth.user.id },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
        },
        cues: {
          orderBy: { occurredAt: "desc" },
        },
        _count: {
          select: { messages: true, cues: true },
        },
      },
    });

    if (!profile) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    const messages = profile.messages.map((msg) => {
      let analysis = null;
      if (msg.analysisJson) {
        try {
          const parsed = CueWiseResponseSchema.safeParse(JSON.parse(msg.analysisJson));
          if (parsed.success) {
            analysis = parsed.data;
          }
        } catch {
          analysis = null;
        }
      }
      return {
        id: msg.id,
        profileId: msg.profileId,
        role: msg.role,
        content: msg.content,
        hasImage: msg.hasImage,
        imageDataUri: msg.imageDataUri,
        analysis,
        createdAt: msg.createdAt,
      };
    });

    return NextResponse.json({
      profile: {
        id: profile.id,
        nickname: profile.nickname,
        stage: profile.stage,
        goal: profile.goal,
        createdAt: profile.createdAt,
        updatedAt: profile.updatedAt,
        _count: profile._count,
      },
      messages,
      cues: profile.cues,
    });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "PostgreSQL DATABASE_URL is not configured.", code: "DB_UNAVAILABLE" },
      { status: 503 }
    );
  }

  const { id } = await context.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = UpdateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile update." },
      { status: 400 }
    );
  }

  try {
    const existing = await prisma.profile.findFirst({
      where: { id, userId: auth.user.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    const profile = await prisma.profile.update({
      where: { id },
      data: parsed.data,
      include: {
        _count: {
          select: { messages: true, cues: true },
        },
      },
    });

    return NextResponse.json({ profile });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "PostgreSQL DATABASE_URL is not configured.", code: "DB_UNAVAILABLE" },
      { status: 503 }
    );
  }

  const { id } = await context.params;

  try {
    const existing = await prisma.profile.findFirst({
      where: { id, userId: auth.user.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Profile not found." }, { status: 404 });
    }

    await prisma.$transaction([
      prisma.cueEntry.deleteMany({ where: { profileId: id } }),
      prisma.message.deleteMany({ where: { profileId: id } }),
      prisma.profile.delete({ where: { id } }),
    ]);

    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
