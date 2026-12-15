import { AzureOpenAI, OpenAI } from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import {
  CUE_WISE_JSON_SCHEMA,
  CueWiseResponseSchema,
  type CueWiseResponse,
} from "./schemas";
import {
  buildCueWiseSystemPrompt,
  type ProfilePromptContext,
} from "./systemPrompt";

export interface AzureConfigStatus {
  configured: boolean;
  missing: string[];
  deployment: string;
}

export function getAzureConfigStatus(): AzureConfigStatus {
  const endpoint = process.env.AZURE_OPENAI_ENDPOINT?.trim();
  const apiKey = process.env.AZURE_OPENAI_API_KEY?.trim();
  const deployment =
    process.env.AZURE_OPENAI_DEPLOYMENT?.trim() || "gpt-5.4-mini";

  const missing: string[] = [];
  if (!endpoint || endpoint.includes("your-resource-name")) {
    missing.push("AZURE_OPENAI_ENDPOINT");
  }
  if (!apiKey || apiKey === "your-azure-openai-api-key") {
    missing.push("AZURE_OPENAI_API_KEY");
  }

  return {
    configured: missing.length === 0,
    missing,
    deployment,
  };
}

export class AzureConfigError extends Error {
  missing: string[];
  constructor(missing: string[]) {
    super(
      `Azure AI Foundry credentials are not configured (${missing.join(", ")}). Add them to your .env file to enable CueWise analysis.`
    );
    this.name = "AzureConfigError";
    this.missing = missing;
  }
}

export interface HistoryTurn {
  role: "USER" | "ASSISTANT";
  content: string;
}

export interface AnalyzeCueInput {
  profileContext: ProfilePromptContext;
  history: HistoryTurn[];
  userMessage: string;
  imageDataUri?: string;
}

export type AzureEndpointMode =
  | "azure-openai"
  | "azure-openai-v1"
  | "foundry-models";

export function normalizeAzureEndpoint(rawEndpoint: string): {
  endpoint: string;
  mode: AzureEndpointMode;
  extractedDeployment?: string;
  extractedApiVersion?: string;
} {
  const trimmed = rawEndpoint.trim();
  try {
    const parsed = new URL(trimmed);
    const deploymentMatch = parsed.pathname.match(
      /\/openai\/deployments\/([^/]+)/i
    );
    const extractedDeployment = deploymentMatch?.[1]
      ? decodeURIComponent(deploymentMatch[1])
      : undefined;
    const extractedApiVersion =
      parsed.searchParams.get("api-version")?.trim() || undefined;

    if (parsed.pathname.startsWith("/openai/v1")) {
      return {
        endpoint: `${parsed.origin}/openai/v1`,
        mode: "azure-openai-v1",
        extractedDeployment,
        extractedApiVersion,
      };
    }

    if (parsed.pathname.startsWith("/models")) {
      return {
        endpoint: `${parsed.origin}/models`,
        mode: "foundry-models",
        extractedDeployment,
        extractedApiVersion,
      };
    }

    // AzureOpenAI appends `/openai/deployments/{deployment}/chat/completions`,
    // so strip `/openai...` or `/api/projects...` if the user pasted a full Target URI.
    if (
      parsed.pathname.startsWith("/openai") ||
      parsed.pathname.startsWith("/api/projects")
    ) {
      return {
        endpoint: parsed.origin,
        mode: "azure-openai",
        extractedDeployment,
        extractedApiVersion,
      };
    }

    return {
      endpoint: `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`,
      mode: "azure-openai",
      extractedDeployment,
      extractedApiVersion,
    };
  } catch {
    return { endpoint: trimmed, mode: "azure-openai" };
  }
}

export async function analyzeBehavioralCue(
  input: AnalyzeCueInput
): Promise<CueWiseResponse> {
  const configStatus = getAzureConfigStatus();
  if (!configStatus.configured) {
    throw new AzureConfigError(configStatus.missing);
  }

  const normalized = normalizeAzureEndpoint(
    process.env.AZURE_OPENAI_ENDPOINT!
  );
  const endpoint = normalized.endpoint;
  const apiKey = process.env.AZURE_OPENAI_API_KEY!.trim();
  const deployment =
    process.env.AZURE_OPENAI_DEPLOYMENT?.trim() ||
    normalized.extractedDeployment ||
    "gpt-5.4-mini";
  const apiVersion =
    process.env.AZURE_OPENAI_API_VERSION?.trim() ||
    normalized.extractedApiVersion ||
    "2025-04-01-preview";

  const client: OpenAI =
    normalized.mode === "azure-openai-v1"
      ? new OpenAI({
          baseURL: endpoint,
          apiKey,
          defaultHeaders: { "api-key": apiKey },
        })
      : normalized.mode === "foundry-models"
        ? new OpenAI({
            baseURL: endpoint,
            apiKey,
            defaultHeaders: { "api-key": apiKey },
            defaultQuery: { "api-version": apiVersion },
          })
        : new AzureOpenAI({
            endpoint,
            apiKey,
            deployment,
            apiVersion,
          });

  const systemPrompt = buildCueWiseSystemPrompt(input.profileContext);

  const messages: ChatCompletionMessageParam[] = [
    { role: "system", content: systemPrompt },
  ];

  for (const turn of input.history) {
    messages.push({
      role: turn.role === "USER" ? "user" : "assistant",
      content: turn.content,
    });
  }

  const trimmedText = input.userMessage.trim();
  if (input.imageDataUri) {
    messages.push({
      role: "user",
      content: [
        {
          type: "text",
          text:
            trimmedText ||
            "Please analyze this chat screenshot for communication tone, effort balance, and behavioral cues.",
        },
        {
          type: "image_url",
          image_url: {
            url: input.imageDataUri,
            detail: "high",
          },
        },
      ],
    });
  } else {
    messages.push({
      role: "user",
      content: trimmedText,
    });
  }

  const completion = await client.chat.completions.create({
    model: deployment,
    messages,
    max_completion_tokens: 1800,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "cue_wise_response",
        strict: true,
        schema: CUE_WISE_JSON_SCHEMA as unknown as Record<string, unknown>,
      },
    },
  });

  const choice = completion.choices[0];
  const rawContent = choice?.message?.content;

  if (!rawContent) {
    const refusal = choice?.message?.refusal;
    throw new Error(
      refusal
        ? `Model refused to process request: ${refusal}`
        : "Azure AI Foundry returned an empty response."
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawContent);
  } catch {
    throw new Error("Azure AI Foundry returned invalid JSON output.");
  }

  return CueWiseResponseSchema.parse(parsedJson);
}

/**
 * Produces a concise text summary of a structured response for storing in Message.content
 * and feeding back into compact conversation history.
 */
export function summarizeAnalysisForHistory(
  analysis: CueWiseResponse
): string {
  if (analysis.safetyTriggered && analysis.safetyGuidance) {
    return `[Safety Support] ${analysis.safetyGuidance.headline}: ${analysis.safetyGuidance.guidance}`;
  }

  const facts = analysis.factsVsAssumptions.facts.slice(0, 2).join("; ");
  const next = analysis.recommendedNextStep.action;
  return `Facts noted: ${facts || "See structured card"}. Recommended next step: ${next}`;
}
