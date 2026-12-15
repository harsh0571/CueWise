import { prisma } from "./prisma";

export interface DailyRateLimitStatus {
  limit: number;
  used: number;
  remaining: number;
}

export function getDailyMessageLimit(): number {
  const raw = process.env.DAILY_MESSAGE_LIMIT?.trim();
  if (!raw) return 20;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 20;
  return parsed;
}

export async function getUserDailyUsage(
  userId: string
): Promise<DailyRateLimitStatus> {
  const limit = getDailyMessageLimit();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const used = await prisma.message.count({
    where: {
      role: "USER",
      createdAt: { gte: since },
      profile: { userId },
    },
  });

  return {
    limit,
    used,
    remaining: Math.max(0, limit - used),
  };
}
