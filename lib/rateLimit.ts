import type { Prisma } from "@prisma/client";
import type { NextRequest } from "next/server";
import {
  buildRequestFingerprint,
  DEVICE_COOKIE_NAME,
  verifySignedDeviceCookieValue,
} from "./deviceCookie";
import { prisma } from "./prisma";

export interface DailyRateLimitStatus {
  limit: number;
  used: number;
  remaining: number;
  dateKey: string;
}

export function getDailyMessageLimit(): number {
  const raw = process.env.DAILY_MESSAGE_LIMIT?.trim();
  if (!raw) return 20;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 20;
  return parsed;
}

export function getKolkataDateKey(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function resolveRateLimitScopeKeys(
  userId: string,
  request?: NextRequest
): string[] {
  const scopes = new Set<string>([`user:${userId}`]);

  if (request) {
    const rawCookie = request.cookies.get(DEVICE_COOKIE_NAME)?.value;
    const deviceId = verifySignedDeviceCookieValue(rawCookie);
    if (deviceId) {
      scopes.add(`device:${deviceId}`);
    }

    const fpHash = buildRequestFingerprint(request.headers);
    if (fpHash) {
      scopes.add(`fp:${fpHash}`);
    }
  }

  return Array.from(scopes);
}

export async function getDailyUsageStatus(
  userId: string,
  request?: NextRequest
): Promise<DailyRateLimitStatus> {
  const limit = getDailyMessageLimit();
  const dateKey = getKolkataDateKey();
  const scopeKeys = resolveRateLimitScopeKeys(userId, request);

  const rows = await prisma.dailyUsage.findMany({
    where: {
      dateKey,
      scopeKey: { in: scopeKeys },
    },
    select: { count: true },
  });

  const used = rows.reduce((max, row) => Math.max(max, row.count), 0);

  return {
    limit,
    used,
    remaining: Math.max(0, limit - used),
    dateKey,
  };
}

export async function incrementDailyUsageScopes(
  tx: Prisma.TransactionClient,
  scopeKeys: string[],
  dateKey: string
): Promise<number> {
  let maxAfter = 0;

  for (const scopeKey of scopeKeys) {
    const updated = await tx.dailyUsage.upsert({
      where: {
        scopeKey_dateKey: {
          scopeKey,
          dateKey,
        },
      },
      create: {
        scopeKey,
        dateKey,
        count: 1,
      },
      update: {
        count: { increment: 1 },
      },
      select: { count: true },
    });
    if (updated.count > maxAfter) {
      maxAfter = updated.count;
    }
  }

  return maxAfter;
}
