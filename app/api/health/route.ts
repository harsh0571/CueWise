import { connection, NextResponse } from "next/server";
import { getAzureConfigStatus } from "@/lib/ai";
import { isDatabaseConfigured } from "@/lib/prisma";
import { getDailyMessageLimit } from "@/lib/rateLimit";
import { isSupabaseAuthConfigured } from "@/lib/supabase/config";

export async function GET() {
  await connection();
  const azure = getAzureConfigStatus();
  const dbConfigured = isDatabaseConfigured();
  const supabaseConfigured = isSupabaseAuthConfigured();
  const groqConfigured = Boolean(process.env.GROQ_API_KEY?.trim());
  const vapidConfigured = Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim()
  );

  return NextResponse.json({
    dbConfigured,
    supabaseConfigured,
    groqConfigured,
    vapidConfigured,
    azureConfigured: azure.configured,
    azureMissing: azure.missing,
    deployment: azure.deployment,
    dailyMessageLimit: getDailyMessageLimit(),
  });
}
