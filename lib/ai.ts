import { AzureOpenAI, OpenAI } from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import {
  CUE_WISE_JSON_SCHEMA,
  CueWiseResponseSchema,
  GOAL_LABELS,
  PATTERN_INSIGHT_JSON_SCHEMA,
  PatternInsightSchema,
  STAGE_LABELS,
  type CueWiseResponse,
  type PatternInsightResponse,
  type RelationshipStageValue,
  type UserGoalValue,
} from "./schemas";
import {
  buildCueWiseSystemPrompt,
  type ProfilePromptContext,
  type TimelineCueContext,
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
      `Azure AI Foundry credentials are not configured (${missing.join(", ")}). Add them to your .env file to enable Dilwise analysis.`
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
  images?: string[];
  swapSenderReceiver?: boolean;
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

function createAzureClient(): { client: OpenAI; deployment: string } {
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

  return { client, deployment };
}

export async function analyzeBehavioralCue(
  input: AnalyzeCueInput
): Promise<CueWiseResponse> {
  const { client, deployment } = createAzureClient();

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
  const imageList =
    input.images && input.images.length > 0
      ? input.images
      : input.imageDataUri
        ? [input.imageDataUri]
        : [];

  if (imageList.length > 0) {
    const swapInstruction = input.swapSenderReceiver
      ? "IMPORTANT SENDER/RECEIVER OVERRIDE: The user indicated that sender/receiver bubble attribution was reversed. For this analysis, treat LEFT-aligned / incoming bubbles as the User ('You') and RIGHT-aligned / outgoing bubbles as the Other Person. Re-evaluate intent, effort, and replies accordingly, and note the swapped perspective concisely in perspectiveNote.\n\n"
      : "";

    const chronologicalHeader =
      imageList.length > 1
        ? `Attached are ${imageList.length} chat screenshots in chronological order (Screenshot 1 through Screenshot ${imageList.length}). Read them in sequence from Screenshot 1 to Screenshot ${imageList.length}.\n\n`
        : "";

    const defaultVisionPrompt =
      imageList.length > 1
        ? "Please analyze these chat screenshots in chronological order for communication tone, effort balance, who initiated or asked questions, and behavioral cues."
        : "Please analyze this chat screenshot for communication tone, effort balance, who initiated or asked questions, and behavioral cues.";

    const contentParts: Array<
      | { type: "text"; text: string }
      | { type: "image_url"; image_url: { url: string; detail: "high" } }
    > = [
      {
        type: "text",
        text: `${swapInstruction}${chronologicalHeader}${trimmedText || defaultVisionPrompt}`,
      },
    ];

    imageList.forEach((imgUrl, idx) => {
      if (imageList.length > 1) {
        contentParts.push({
          type: "text",
          text: `Screenshot ${idx + 1} of ${imageList.length}:`,
        });
      }
      contentParts.push({
        type: "image_url",
        image_url: {
          url: imgUrl,
          detail: "high",
        },
      });
    });

    messages.push({
      role: "user",
      content: contentParts,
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

  const parsed = CueWiseResponseSchema.parse(parsedJson);
  if (parsed.safetyTriggered && parsed.responseMode !== "SAFETY") {
    return { ...parsed, responseMode: "SAFETY" };
  }
  return parsed;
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

  if (analysis.responseMode === "CHAT" && analysis.chatReply?.trim()) {
    return analysis.chatReply.trim();
  }

  if (analysis.theRead?.trim()) {
    const next = analysis.recommendedNextStep.action?.trim();
    return next
      ? `${analysis.theRead.trim()} Next move: ${next}`
      : analysis.theRead.trim();
  }

  const facts = analysis.factsVsAssumptions.facts.slice(0, 2).join("; ");
  const next = analysis.recommendedNextStep.action;
  return `Facts noted: ${facts || "See structured card"}. Recommended next step: ${next}`;
}

export interface GeneratePatternInsightInput {
  nickname: string;
  stage: RelationshipStageValue;
  goal: UserGoalValue;
  cues: TimelineCueContext[];
  userMessages: Array<{ content: string; createdAt: Date }>;
}

export async function generatePatternInsight(
  input: GeneratePatternInsightInput
): Promise<PatternInsightResponse> {
  const { client, deployment } = createAzureClient();

  const stageLabel = STAGE_LABELS[input.stage] ?? input.stage;
  const goalLabel = GOAL_LABELS[input.goal] ?? input.goal;

  const cueLines = input.cues
    .map((cue, idx) => {
      const dateStr = cue.occurredAt.toISOString().split("T")[0];
      return `${idx + 1}. [${dateStr}] [${cue.flagType}] (${cue.category}) ${cue.summary}`;
    })
    .join("\n");

  const userMessageLines =
    input.userMessages.length === 0
      ? "No user chat messages recorded yet (cues were logged manually)."
      : input.userMessages
          .map((msg, idx) => {
            const dateStr = msg.createdAt.toISOString().split("T")[0];
            return `${idx + 1}. [${dateStr}] "${msg.content.slice(0, 350)}"`;
          })
          .join("\n");

  const systemPrompt = `You are Dilwise, a calm, grounded AI relationship pattern and self-reflection assistant.

TASK
Analyze a user's logged behavioral timeline and recent reflections for one relationship profile, and return a concise, grounded JSON synthesis with three fields:
1. "patternSummary" (2-3 sentences): Summarize what is actually repeating or shifting over time in the other person's behavior. Stay strictly grounded in the logged facts (consistency, follow-through, communication, boundaries) without dramatizing or inventing motives.
2. "mirrorInsight" (2-3 sentences): "Your Pattern (Mirror Mode)" — offer a warm, honest, non-judgmental reflection on the USER's own habits across these entries and messages (for example: rushing to worst-case assumptions during delays, over-apologizing when setting boundaries, seeking reassurance instead of asking directly, or communicating steadily after pausing). Never scold or diagnose; speak like a wise, caring friend.
3. "weeklyFocus" (1 concrete sentence): One practical habit, boundary, or mindset for the user to practice this week aligned with their goal.

Return ONLY valid JSON matching the PatternInsightResponse schema.`;

  const userPrompt = `PROFILE CONTEXT
- Nickname: ${input.nickname}
- Stage: ${stageLabel}
- Goal: ${goalLabel}

LOGGED BEHAVIORAL CUES (newest first, up to 20):
${cueLines}

RECENT USER MESSAGES (newest first, up to 10):
${userMessageLines}`;

  const completion = await client.chat.completions.create({
    model: deployment,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    max_completion_tokens: 900,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "pattern_mirror_insight",
        strict: true,
        schema: PATTERN_INSIGHT_JSON_SCHEMA as unknown as Record<string, unknown>,
      },
    },
  });

  const choice = completion.choices[0];
  const rawContent = choice?.message?.content;

  if (!rawContent) {
    const refusal = choice?.message?.refusal;
    throw new Error(
      refusal
        ? `Model refused to generate pattern insight: ${refusal}`
        : "Azure AI Foundry returned an empty insight response."
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawContent);
  } catch {
    throw new Error("Azure AI Foundry returned invalid JSON for pattern insight.");
  }

  return PatternInsightSchema.parse(parsedJson);
}
