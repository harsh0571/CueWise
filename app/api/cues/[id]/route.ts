import { NextRequest, NextResponse } from "next/server";
import {
  getDatabaseErrorResponse,
  isDatabaseConfigured,
  prisma,
} from "@/lib/prisma";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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
    const existing = await prisma.cueEntry.findUnique({ where: { id } });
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
