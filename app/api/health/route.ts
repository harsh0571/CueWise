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

  return NextResponse.json({
    dbConfigured,
    supabaseConfigured,
    azureConfigured: azure.configured,
    azureMissing: azure.missing,
    deployment: azure.deployment,
    dailyMessageLimit: getDailyMessageLimit(),
  });
}
