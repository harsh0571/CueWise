import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  getDatabaseErrorResponse,
  isDatabaseConfigured,
  prisma,
} from "@/lib/prisma";
import { CreateFeedbackSchema } from "@/lib/schemas";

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

  const parsed = CreateFeedbackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid feedback payload." },
      { status: 400 }
    );
  }

  const { type, helpful, category, rating, comment, messageId } = parsed.data;

  try {
    if (messageId) {
      const ownedMessage = await prisma.message.findFirst({
        where: {
          id: messageId,
          profile: { userId: auth.user.id },
        },
        select: { id: true },
      });
      if (!ownedMessage) {
        return NextResponse.json(
          { error: "Referenced message not found." },
          { status: 404 }
        );
      }
    }

    if (type === "CARD_RATING" && messageId) {
      const existing = await prisma.feedback.findFirst({
        where: {
          userId: auth.user.id,
          type: "CARD_RATING",
          messageId,
        },
        select: { id: true },
      });

      if (existing) {
        const updated = await prisma.feedback.update({
          where: { id: existing.id },
          data: {
            helpful: helpful ?? null,
            category: category || null,
            comment: comment || null,
          },
          select: {
            id: true,
            type: true,
            helpful: true,
            category: true,
            rating: true,
          },
        });
        return NextResponse.json({ ok: true, feedback: updated });
      }
    }

    const created = await prisma.feedback.create({
      data: {
        userId: auth.user.id,
        type,
        helpful: type === "CARD_RATING" ? (helpful ?? null) : null,
        category: category || null,
        rating: type === "GENERAL" ? (rating ?? null) : null,
        comment: comment || null,
        messageId: messageId || null,
      },
      select: {
        id: true,
        type: true,
        helpful: true,
        category: true,
        rating: true,
      },
    });

    return NextResponse.json({ ok: true, feedback: created }, { status: 201 });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
