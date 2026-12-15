import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export function isDatabaseConfigured(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return false;
  if (url.includes("USER:PASSWORD@HOST")) return false;
  return true;
}

export function getDatabaseErrorResponse(error: unknown): {
  status: number;
  body: { error: string; code: string };
} {
  const message =
    error instanceof Error ? error.message : "Unknown database error";
  const lower = message.toLowerCase();

  if (
    !isDatabaseConfigured() ||
    lower.includes("environment variable not found: database_url") ||
    lower.includes("can't reach database server") ||
    lower.includes("econnrefused") ||
    lower.includes("enotfound") ||
    lower.includes("authentication failed") ||
    lower.includes("does not exist")
  ) {
    return {
      status: 503,
      body: {
        error:
          "PostgreSQL database is not configured or unreachable. Set a valid DATABASE_URL (and DIRECT_URL if pooled) in .env and run `npx prisma db push`.",
        code: "DB_UNAVAILABLE",
      },
    };
  }

  return {
    status: 500,
    body: {
      error: "Database operation failed. Please try again.",
      code: "DB_ERROR",
    },
  };
}
