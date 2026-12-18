import crypto from "node:crypto";
import { connection, NextRequest, NextResponse } from "next/server";
import {
  getDatabaseErrorResponse,
  isDatabaseConfigured,
  prisma,
} from "@/lib/prisma";
import {
  isVapidConfigured,
  sendDiscreetPushNotifications,
} from "@/lib/push";

function isAuthorizedCronRequest(
  authHeader: string | null,
  expectedSecret: string
): boolean {
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return false;
  }
  const provided = authHeader.slice("Bearer ".length).trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expectedSecret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET(request: NextRequest) {
  await connection();

  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured.", code: "CRON_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  if (
    !isAuthorizedCronRequest(
      request.headers.get("authorization"),
      cronSecret
    )
  ) {
    return NextResponse.json(
      { error: "Unauthorized.", code: "UNAUTHORIZED" },
      { status: 401 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "PostgreSQL DATABASE_URL is not configured.", code: "DB_UNAVAILABLE" },
      { status: 503 }
    );
  }

  if (!isVapidConfigured()) {
    return NextResponse.json(
      {
        error: "VAPID keys are not configured.",
        code: "VAPID_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const subscriptions = await prisma.pushSubscription.findMany({
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });

    if (subscriptions.length === 0) {
      return NextResponse.json({
        ok: true,
        total: 0,
        sent: 0,
        removed: 0,
        failed: 0,
      });
    }

    // Strictly discreet payload: never include partner nicknames or private chat details.
    const result = await sendDiscreetPushNotifications(subscriptions, {
      title: "Dilwise",
      body: "Take 1 minute to check in on your week?",
      url: "/app",
    });

    return NextResponse.json({
      ok: true,
      total: subscriptions.length,
      ...result,
    });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
