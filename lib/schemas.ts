import { z } from "zod";

export const RELATIONSHIP_STAGES = [
  "CRUSH",
  "TALKING_STAGE",
  "SITUATIONSHIP",
  "COMMITTED_PARTNER",
] as const;

export type RelationshipStageValue = (typeof RELATIONSHIP_STAGES)[number];

export const STAGE_LABELS: Record<RelationshipStageValue, string> = {
  CRUSH: "Crush",
  TALKING_STAGE: "Talking",
  SITUATIONSHIP: "Situationship",
  COMMITTED_PARTNER: "Committed",
};

export const USER_GOALS = [
  "SEEK_CLARITY",
  "SET_BOUNDARY",
  "DECIDE_MOVE_ON",
  "IMPROVE_COMMUNICATION",
] as const;

export type UserGoalValue = (typeof USER_GOALS)[number];

export const GOAL_LABELS: Record<UserGoalValue, string> = {
  SEEK_CLARITY: "Seek Clarity",
  SET_BOUNDARY: "Set a Boundary",
  DECIDE_MOVE_ON: "Decide Whether to Move On",
  IMPROVE_COMMUNICATION: "Improve Communication",
};

export const FLAG_TYPES = ["GREEN", "YELLOW", "RED"] as const;
export type FlagTypeValue = (typeof FLAG_TYPES)[number];

export const CUE_CATEGORIES = [
  "Consistency",
  "Communication",
  "Boundaries",
  "Effort",
  "Respect",
  "Accountability",
  "Emotional Availability",
  "Other",
] as const;

export const SafetyResourceSchema = z.object({
  name: z.string(),
  contact: z.string(),
  description: z.string(),
});

export const SafetyGuidanceSchema = z.object({
  headline: z.string(),
  guidance: z.string(),
  resources: z.array(SafetyResourceSchema),
});

export const InterpretationSchema = z.object({
  title: z.string(),
  explanation: z.string(),
  likelihood: z.enum(["High", "Medium", "Low"]),
});

export const ExtractedCueSchema = z.object({
  summary: z.string(),
  flagType: z.enum(FLAG_TYPES),
  category: z.string(),
});

export const RESPONSE_MODES = ["CHAT", "ANALYSIS", "SAFETY"] as const;
export type ResponseModeValue = (typeof RESPONSE_MODES)[number];

export const CueWiseResponseSchema = z.object({
  responseMode: z.enum(RESPONSE_MODES).optional().default("ANALYSIS"),
  chatReply: z.string().nullable().optional(),
  safetyTriggered: z.boolean(),
  safetyGuidance: SafetyGuidanceSchema.nullable(),
  clarifyingQuestions: z.array(z.string()).max(2),
  factsVsAssumptions: z.object({
    facts: z.array(z.string()),
    assumptions: z.array(z.string()),
  }),
  signalBreakdown: z.object({
    greenFlags: z.array(z.string()),
    yellowFlags: z.array(z.string()),
    redFlags: z.array(z.string()),
  }),
  plausibleInterpretations: z.array(InterpretationSchema),
  otherSidePerspective: z.string().nullable().optional(),
  perspectiveNote: z.string().nullable().optional(),
  theRead: z.string().optional(),
  keySignals: z.array(z.string()).max(4).optional(),
  recommendedNextStep: z.object({
    action: z.string(),
    rationale: z.string(),
    suggestedMessageDraft: z.string().nullable(),
  }),
  extractedCue: ExtractedCueSchema.nullable(),
  disclaimerNote: z.string(),
});

export type CueWiseResponse = z.infer<typeof CueWiseResponseSchema>;

/**
 * Strict JSON Schema passed to Azure AI Foundry (gpt-5.4-mini) via `response_format`.
 * Every object defines `additionalProperties: false` and lists all properties in `required`.
 */
export const CUE_WISE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "responseMode",
    "chatReply",
    "safetyTriggered",
    "safetyGuidance",
    "perspectiveNote",
    "theRead",
    "keySignals",
    "clarifyingQuestions",
    "factsVsAssumptions",
    "signalBreakdown",
    "plausibleInterpretations",
    "otherSidePerspective",
    "recommendedNextStep",
    "extractedCue",
    "disclaimerNote",
  ],
  properties: {
    responseMode: {
      type: "string",
      enum: ["CHAT", "ANALYSIS", "SAFETY"],
    },
    chatReply: {
      anyOf: [{ type: "null" }, { type: "string" }],
    },
    safetyTriggered: { type: "boolean" },
    safetyGuidance: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["headline", "guidance", "resources"],
          properties: {
            headline: { type: "string" },
            guidance: { type: "string" },
            resources: {
              type: "array",
              items: {
                type: "object",
                additionalProperties: false,
                required: ["name", "contact", "description"],
                properties: {
                  name: { type: "string" },
                  contact: { type: "string" },
                  description: { type: "string" },
                },
              },
            },
          },
        },
      ],
    },
    perspectiveNote: {
      anyOf: [{ type: "null" }, { type: "string" }],
    },
    theRead: { type: "string" },
    keySignals: {
      type: "array",
      items: { type: "string" },
    },
    clarifyingQuestions: {
      type: "array",
      items: { type: "string" },
    },
    factsVsAssumptions: {
      type: "object",
      additionalProperties: false,
      required: ["facts", "assumptions"],
      properties: {
        facts: { type: "array", items: { type: "string" } },
        assumptions: { type: "array", items: { type: "string" } },
      },
    },
    signalBreakdown: {
      type: "object",
      additionalProperties: false,
      required: ["greenFlags", "yellowFlags", "redFlags"],
      properties: {
        greenFlags: { type: "array", items: { type: "string" } },
        yellowFlags: { type: "array", items: { type: "string" } },
        redFlags: { type: "array", items: { type: "string" } },
      },
    },
    plausibleInterpretations: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["title", "explanation", "likelihood"],
        properties: {
          title: { type: "string" },
          explanation: { type: "string" },
          likelihood: { type: "string", enum: ["High", "Medium", "Low"] },
        },
      },
    },
    otherSidePerspective: {
      anyOf: [{ type: "null" }, { type: "string" }],
    },
    recommendedNextStep: {
      type: "object",
      additionalProperties: false,
      required: ["action", "rationale", "suggestedMessageDraft"],
      properties: {
        action: { type: "string" },
        rationale: { type: "string" },
        suggestedMessageDraft: {
          anyOf: [{ type: "null" }, { type: "string" }],
        },
      },
    },
    extractedCue: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["summary", "flagType", "category"],
          properties: {
            summary: { type: "string" },
            flagType: { type: "string", enum: ["GREEN", "YELLOW", "RED"] },
            category: { type: "string" },
          },
        },
      ],
    },
    disclaimerNote: { type: "string" },
  },
} as const;

export const CreateProfileSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(1, "Please enter a name or nickname.")
    .max(80, "Name must be 80 characters or fewer."),
  stage: z.enum(RELATIONSHIP_STAGES),
  goal: z.enum(USER_GOALS),
});

export const UpdateProfileSchema = CreateProfileSchema.partial().refine(
  (data) =>
    data.nickname !== undefined ||
    data.stage !== undefined ||
    data.goal !== undefined,
  { message: "At least one field must be provided to update." }
);

export const MAX_SCREENSHOT_BYTES = 4 * 1024 * 1024; // 4 MB
export const MAX_SCREENSHOTS_PER_MESSAGE = 5;

const ALLOWED_IMAGE_DATA_URI_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/;

export function getImageDataUriBytes(dataUri: string): number {
  const match = ALLOWED_IMAGE_DATA_URI_RE.exec(dataUri);
  if (!match) return 0;
  return Buffer.from(match[2], "base64").byteLength;
}

export function validateImageDataUri(dataUri: string): string | null {
  const match = ALLOWED_IMAGE_DATA_URI_RE.exec(dataUri);
  if (!match) {
    return "Unsupported file type. Please upload a PNG, JPEG, WebP, or GIF image.";
  }
  const base64Payload = match[2];
  const decodedBytes = Buffer.from(base64Payload, "base64").byteLength;
  if (decodedBytes > MAX_SCREENSHOT_BYTES) {
    return "Screenshot exceeds the 4 MB size limit. Please upload a smaller or cropped image.";
  }
  return null;
}

export const ChatRequestSchema = z.object({
  profileId: z.string().min(1, "Active profile ID is required."),
  message: z.string().trim().max(4000, "Message is too long."),
  imageDataUri: z.string().max(7_000_000, "Screenshot exceeds the 4 MB limit.").optional(),
  images: z
    .array(z.string().max(7_000_000, "Each screenshot must be under 4 MB."))
    .max(
      MAX_SCREENSHOTS_PER_MESSAGE,
      `You can attach up to ${MAX_SCREENSHOTS_PER_MESSAGE} screenshots per message.`
    )
    .optional(),
  persistImage: z.boolean().optional().default(false),
  swapSenderReceiver: z.boolean().optional().default(false),
});

export const CreateCueSchema = z.object({
  profileId: z.string().min(1),
  summary: z.string().trim().min(3).max(500),
  flagType: z.enum(FLAG_TYPES),
  category: z.string().trim().min(2).max(50),
  occurredAt: z.string().datetime().optional(),
});

export const PatternInsightRequestSchema = z.object({
  profileId: z.string().min(1, "Active profile ID is required."),
});

export const PatternInsightSchema = z.object({
  patternSummary: z.string(),
  mirrorInsight: z.string(),
  weeklyFocus: z.string(),
});

export type PatternInsightResponse = z.infer<typeof PatternInsightSchema>;

export const PATTERN_INSIGHT_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["patternSummary", "mirrorInsight", "weeklyFocus"],
  properties: {
    patternSummary: { type: "string" },
    mirrorInsight: { type: "string" },
    weeklyFocus: { type: "string" },
  },
} as const;

export const FEEDBACK_TYPES = ["CARD_RATING", "GENERAL"] as const;
export type FeedbackTypeValue = (typeof FEEDBACK_TYPES)[number];

export const GENERAL_FEEDBACK_CATEGORIES = [
  "Feature Idea",
  "Bug",
  "AI Quality",
  "UI / Design",
  "Other",
] as const;

export const CARD_NEGATIVE_TAGS = [
  "Missed context",
  "Too harsh / off-tone",
  "Confusing draft",
  "Other",
] as const;

export const CreateFeedbackSchema = z
  .object({
    type: z.enum(FEEDBACK_TYPES),
    helpful: z.boolean().optional(),
    category: z.string().trim().max(60).optional(),
    rating: z.number().int().min(1).max(5).optional(),
    comment: z.string().trim().max(1000).optional(),
    messageId: z.string().trim().min(1).max(120).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type === "CARD_RATING" && data.helpful === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "helpful boolean is required for CARD_RATING.",
      });
    }
    if (
      data.type === "GENERAL" &&
      data.rating === undefined &&
      !data.comment
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please add a rating or a brief comment.",
      });
    }
  });
