import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import {
  getDatabaseErrorResponse,
  isDatabaseConfigured,
  prisma,
} from "@/lib/prisma";
import { isVapidConfigured } from "@/lib/push";

const SubscribeSchema = z.object({
  endpoint: z.string().url("Valid push endpoint URL is required."),
  keys: z.object({
    p256dh: z.string().min(1, "p256dh key is required."),
    auth: z.string().min(1, "auth key is required."),
  }),
});

export async function GET(request: NextRequest) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "PostgreSQL DATABASE_URL is not configured.", code: "DB_UNAVAILABLE" },
      { status: 503 }
    );
  }

  const endpoint = request.nextUrl.searchParams.get("endpoint")?.trim();

  try {
    const count = await prisma.pushSubscription.count({
      where: {
        userId: auth.user.id,
        ...(endpoint ? { endpoint } : {}),
      },
    });

    return NextResponse.json({
      configured: isVapidConfigured(),
      subscribed: count > 0,
      count,
    });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function POST(request: NextRequest) {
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

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = SubscribeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid push subscription." },
      { status: 400 }
    );
  }

  const { endpoint, keys } = parsed.data;

  try {
    const subscription = await prisma.pushSubscription.upsert({
      where: { endpoint },
      create: {
        userId: auth.user.id,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
      },
      update: {
        userId: auth.user.id,
        p256dh: keys.p256dh,
        auth: keys.auth,
      },
    });

    return NextResponse.json({ subscribed: true, id: subscription.id });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireUser();
  if (auth.errorResponse) return auth.errorResponse;

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "PostgreSQL DATABASE_URL is not configured.", code: "DB_UNAVAILABLE" },
      { status: 503 }
    );
  }

  let endpoint: string | undefined;
  try {
    const body = (await request.json()) as { endpoint?: string };
    if (typeof body?.endpoint === "string" && body.endpoint.trim()) {
      endpoint = body.endpoint.trim();
    }
  } catch {
    // Allow DELETE without a JSON body to remove all subscriptions for this user
  }

  try {
    const deleted = await prisma.pushSubscription.deleteMany({
      where: {
        userId: auth.user.id,
        ...(endpoint ? { endpoint } : {}),
      },
    });

    return NextResponse.json({
      subscribed: false,
      removed: deleted.count,
    });
  } catch (error) {
    const err = getDatabaseErrorResponse(error);
    return NextResponse.json(err.body, { status: err.status });
  }
}
