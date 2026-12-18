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

  return NextResponse.json({
    dbConfigured,
    supabaseConfigured,
    groqConfigured,
    azureConfigured: azure.configured,
    azureMissing: azure.missing,
    deployment: azure.deployment,
    dailyMessageLimit: getDailyMessageLimit(),
  });
}
