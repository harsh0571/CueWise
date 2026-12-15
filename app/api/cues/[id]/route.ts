import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  getDatabaseErrorResponse,
  isDatabaseConfigured,
  prisma,
} from "@/lib/prisma";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;

  try {
    const existing = await prisma.cueEntry.findFirst({
      where: {
        id,
        profile: { userId: auth.user.id },
      },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Cue entry not found." }, { status: 404 });
    }

    await prisma.cueEntry.delete({ where: { id } });
    return NextResponse.json({ deleted: true, id });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
