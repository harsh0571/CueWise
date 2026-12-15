import { connection, NextResponse } from "next/server";
import { getAzureConfigStatus } from "@/lib/ai";
import { isDatabaseConfigured } from "@/lib/prisma";

export async function GET() {
  await connection();
  const azure = getAzureConfigStatus();
  const dbConfigured = isDatabaseConfigured();

  return NextResponse.json({
    dbConfigured,
    azureConfigured: azure.configured,
    azureMissing: azure.missing,
    deployment: azure.deployment,
  });
}
