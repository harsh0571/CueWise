import { connection, NextRequest, NextResponse } from "next/server";
import { getDatabaseErrorResponse, isDatabaseConfigured, prisma } from "@/lib/prisma";
import { CreateProfileSchema } from "@/lib/schemas";

export async function GET() {
  await connection();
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
    const profiles = await prisma.profile.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        _count: {
          select: {
            messages: true,
            cues: true,
          },
        },
      },
    });

    return NextResponse.json({ profiles });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json({ ...err.body, profiles: [] }, { status: err.status });
  }
}

export async function POST(request: NextRequest) {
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
