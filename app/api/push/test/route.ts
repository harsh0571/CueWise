import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import {
  getDatabaseErrorResponse,
  isDatabaseConfigured,
  prisma,
} from "@/lib/prisma";
import {
  isVapidConfigured,
  sendDiscreetPushNotifications,
} from "@/lib/push";

export async function POST() {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "PostgreSQL DATABASE_URL is not configured.", code: "DB_UNAVAILABLE" },
      { status: 503 }
    );
  }

  if (!isVapidConfigured()) {
    return NextResponse.json(
      {
        error:
          "Web Push is not configured yet. Add NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY to .env.",
        code: "VAPID_NOT_CONFIGURED",
      },
      { status: 503 }
    );
  }

  try {
    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userId: auth.user.id },
      select: { id: true, endpoint: true, p256dh: true, auth: true },
    });

    if (subscriptions.length === 0) {
      return NextResponse.json(
        { error: "Enable notifications on this device first." },
        { status: 400 }
      );
    }

    const result = await sendDiscreetPushNotifications(subscriptions, {
      title: "CueWise",
      body: "Your private reflection space is ready whenever you need it.",
      url: "/app",
    });

    if (result.sent === 0) {
      return NextResponse.json(
        {
          error:
            "Subscription expired or could not be delivered. Please re-enable notifications.",
          ...result,
        },
        { status: 410 }
      );
    }

    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
