import { connection, NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { getDatabaseErrorResponse, isDatabaseConfigured, prisma } from "@/lib/prisma";
import { getDailyUsageStatus } from "@/lib/rateLimit";
import { CreateProfileSchema } from "@/lib/schemas";

export async function GET(request: NextRequest) {
  await connection();
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "PostgreSQL DATABASE_URL is not configured yet. Add your PostgreSQL connection string in .env and run `npx prisma db push`.",
        code: "DB_UNAVAILABLE",
        profiles: [],
      },
      { status: 503 }
    );
  }

  try {
    const [profiles, rateLimit] = await Promise.all([
      prisma.profile.findMany({
        where: { userId: auth.user.id },
        orderBy: { updatedAt: "desc" },
        include: {
          _count: {
            select: {
              messages: true,
              cues: true,
            },
          },
        },
      }),
      getDailyUsageStatus(auth.user.id, request),
    ]);

    return NextResponse.json({
      profiles,
      user: {
        id: auth.user.id,
        email: auth.user.email ?? null,
      },
      rateLimit,
    });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json({ ...err.body, profiles: [] }, { status: err.status });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "PostgreSQL DATABASE_URL is not configured yet. Add your PostgreSQL connection string in .env and run `npx prisma db push`.",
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

  const parsed = CreateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid profile data." },
      { status: 400 }
    );
  }

  try {
    const profile = await prisma.profile.create({
      data: {
        userId: auth.user.id,
        nickname: parsed.data.nickname,
        stage: parsed.data.stage,
        goal: parsed.data.goal,
      },
      include: {
        _count: {
          select: {
            messages: true,
            cues: true,
          },
        },
      },
    });

    return NextResponse.json({ profile }, { status: 201 });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
