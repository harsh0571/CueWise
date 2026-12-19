import type {
  CueWiseResponse,
  FlagTypeValue,
  RelationshipStageValue,
  UserGoalValue,
} from "./schemas";

export interface ProfileSummary {
  id: string;
  nickname: string;
  stage: RelationshipStageValue;
  goal: UserGoalValue;
  createdAt: string;
  updatedAt: string;
  _count?: {
    messages: number;
    cues: number;
  };
}

export interface ChatMessageItem {
  id: string;
  profileId: string;
  role: "USER" | "ASSISTANT";
  content: string;
  hasImage: boolean;
  imageDataUri: string | null;
  imageDataUris?: string[];
  imageCount?: number;
  analysis: CueWiseResponse | null;
  createdAt: string;
}

export interface CueItem {
  id: string;
  profileId: string;
  sourceMessageId: string | null;
  summary: string;
  flagType: FlagTypeValue;
  category: string;
  occurredAt: string;
  createdAt: string;
}

export interface CueSummaryStats {
  total: number;
  counts: {
    GREEN: number;
    YELLOW: number;
    RED: number;
  };
  topCategories: Array<{ category: string; count: number }>;
}

export interface DailyRateLimit {
  limit: number;
  used: number;
  remaining: number;
}

export interface HealthStatus {
  dbConfigured: boolean;
  supabaseConfigured: boolean;
  groqConfigured?: boolean;
  vapidConfigured?: boolean;
  azureConfigured: boolean;
  azureMissing: string[];
  deployment: string;
  dailyMessageLimit: number;
}
