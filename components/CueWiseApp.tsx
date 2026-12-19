"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Database,
  History,
  Loader2,
  MessageCircle,
  PanelLeft,
} from "lucide-react";
import {
  STAGE_LABELS,
  type RelationshipStageValue,
  type UserGoalValue,
} from "@/lib/schemas";
import { createClient } from "@/lib/supabase/client";
import type {
  ChatMessageItem,
  CueItem,
  DailyRateLimit,
  HealthStatus,
  ProfileSummary,
} from "@/lib/types";
import { ChatInterface } from "./ChatInterface";
import { CueWiseLogo } from "./CueWiseLogo";
import { InstallBanner } from "./InstallBanner";
import { PENDING_DRAFT_STORAGE_KEY } from "./LandingDemo";
import { GoalPillSelector, StagePillSelector } from "./StagePillSelector";
import { TimelineView } from "./TimelineView";
import { WorkspaceSidebar } from "./WorkspaceSidebar";

export function CueWiseApp() {
  const router = useRouter();
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [rateLimit, setRateLimit] = useState<DailyRateLimit | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [pendingDraft, setPendingDraft] = useState<string>("");

  const [profiles, setProfiles] = useState<ProfileSummary[]>([]);
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [cues, setCues] = useState<CueItem[]>([]);
  const [activeTab, setActiveTab] = useState<"chat" | "timeline">("chat");

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Session-only screenshot memory keyed by assistantMessage.id so "Swap who's who"
  // works on every screenshot analysis in the current session even when images aren't saved to DB.
  const [sessionImagesByAssistantId, setSessionImagesByAssistantId] = useState<
    Record<string, { images: string[]; userText: string; swapped: boolean }>
  >({});

  // Inline first-profile onboarding state when user has 0 profiles
  const [onboardingName, setOnboardingName] = useState("");
  const [onboardingStage, setOnboardingStage] =
    useState<RelationshipStageValue>("TALKING_STAGE");
  const [onboardingGoal, setOnboardingGoal] =
    useState<UserGoalValue>("SEEK_CLARITY");
  const [onboardingSubmitting, setOnboardingSubmitting] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);

  const handleUnauthorized = useCallback(() => {
    router.push("/login");
    router.refresh();
  }, [router]);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      router.push("/login");
      router.refresh();
    }
  };

  const loadProfileDetails = useCallback(
    async (profileId: string) => {
      setLoadingProfile(true);
      try {
        const res = await fetch(`/api/profiles/${profileId}`);
        if (res.status === 401) {
          handleUnauthorized();
          return;
        }
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Failed to load profile history.");
        }
        setMessages(data.messages ?? []);
        setCues(data.cues ?? []);
      } catch (err) {
        setDbError(
          err instanceof Error ? err.message : "Could not load profile details."
        );
      } finally {
        setLoadingProfile(false);
      }
    },
    [handleUnauthorized]
  );

  const loadInitialData = useCallback(async () => {
    try {
      const [healthRes, profilesRes] = await Promise.all([
        fetch("/api/health"),
        fetch("/api/profiles"),
      ]);

      if (healthRes.ok) {
        const healthData = (await healthRes.json()) as HealthStatus;
        setHealth(healthData);
      }

      if (profilesRes.status === 401) {
        handleUnauthorized();
        return;
      }

      const profilesData = await profilesRes.json();
      if (!profilesRes.ok) {
        setDbError(
          profilesData.error ||
            "PostgreSQL database is unavailable. Check DATABASE_URL in .env."
        );
        setProfiles([]);
        return;
      }

      setDbError(null);
      setUserEmail(profilesData.user?.email ?? null);
      setRateLimit(profilesData.rateLimit ?? null);
      const list: ProfileSummary[] = profilesData.profiles ?? [];
      setProfiles(list);
      if (list.length > 0) {
        const firstId = list[0].id;
        setActiveProfileId(firstId);
        const detailRes = await fetch(`/api/profiles/${firstId}`);
        if (detailRes.status === 401) {
          handleUnauthorized();
          return;
        }
        if (detailRes.ok) {
          const detailData = await detailRes.json();
          setMessages(detailData.messages ?? []);
          setCues(detailData.cues ?? []);
        }
      } else {
        setActiveProfileId(null);
        setMessages([]);
        setCues([]);
      }
    } catch {
      setDbError("Unable to reach the Dilwise backend.");
    } finally {
      setLoadingInit(false);
    }
  }, [handleUnauthorized]);

  const handleRetryConnection = useCallback(() => {
    setLoadingInit(true);
    setDbError(null);
    void loadInitialData();
  }, [loadInitialData]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [healthRes, profilesRes] = await Promise.all([
          fetch("/api/health"),
          fetch("/api/profiles"),
        ]);
        if (!active) return;

        if (healthRes.ok) {
          const healthData = (await healthRes.json()) as HealthStatus;
          setHealth(healthData);
        }

        if (profilesRes.status === 401) {
          handleUnauthorized();
          return;
        }

        const profilesData = await profilesRes.json();
        if (!active) return;

        if (!profilesRes.ok) {
          setDbError(
            profilesData.error ||
              "PostgreSQL database is unavailable. Check DATABASE_URL in .env."
          );
          setProfiles([]);
          return;
        }

        setDbError(null);
        setUserEmail(profilesData.user?.email ?? null);
        setRateLimit(profilesData.rateLimit ?? null);
        try {
          const savedDraft =
            window.sessionStorage.getItem(PENDING_DRAFT_STORAGE_KEY) ||
            window.sessionStorage.getItem("cuewise_pending_draft");
          if (savedDraft?.trim()) {
            setPendingDraft(savedDraft);
            window.sessionStorage.removeItem(PENDING_DRAFT_STORAGE_KEY);
            window.sessionStorage.removeItem("cuewise_pending_draft");
          }
        } catch {
          // Ignore storage access errors
        }
        const list: ProfileSummary[] = profilesData.profiles ?? [];
        setProfiles(list);
        if (list.length > 0) {
          const firstId = list[0].id;
          setActiveProfileId(firstId);
          const detailRes = await fetch(`/api/profiles/${firstId}`);
          if (active && detailRes.status === 401) {
            handleUnauthorized();
            return;
          }
          if (active && detailRes.ok) {
            const detailData = await detailRes.json();
            setMessages(detailData.messages ?? []);
            setCues(detailData.cues ?? []);
          }
        }
      } catch {
        if (active) setDbError("Unable to reach the Dilwise backend.");
      } finally {
        if (active) setLoadingInit(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [handleUnauthorized]);

  const activeProfile =
    profiles.find((p) => p.id === activeProfileId) ?? null;

  const handleSelectProfile = async (profileId: string) => {
    setActiveProfileId(profileId);
    await loadProfileDetails(profileId);
  };

  const handleCreateProfile = async (input: {
    nickname: string;
    stage: RelationshipStageValue;
    goal: UserGoalValue;
  }) => {
    const res = await fetch("/api/profiles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Could not create profile.");
    }
    const created: ProfileSummary = data.profile;
    setProfiles((prev) => [created, ...prev]);
    setActiveProfileId(created.id);
    setMessages([]);
    setCues([]);
    setActiveTab("chat");
  };

  const handleUpdateProfile = async (
    id: string,
    input: {
      nickname: string;
      stage: RelationshipStageValue;
      goal: UserGoalValue;
    }
  ) => {
    const res = await fetch(`/api/profiles/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || "Could not update profile.");
    }
    const updated: ProfileSummary = data.profile;
    setProfiles((prev) => prev.map((p) => (p.id === id ? updated : p)));
  };

  const handleDeleteProfile = async (id: string) => {
    const res = await fetch(`/api/profiles/${id}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setDbError(data.error || "Failed to delete profile.");
      return;
    }

    const remaining = profiles.filter((p) => p.id !== id);
    setProfiles(remaining);
    if (remaining.length > 0) {
      setActiveProfileId(remaining[0].id);
      await loadProfileDetails(remaining[0].id);
    } else {
      setActiveProfileId(null);
      setMessages([]);
      setCues([]);
    }
  };

  const handleMessageSent = async ({
    userMessage,
    assistantMessage,
    cueAdded,
    rateLimit: nextRateLimit,
    sentImages,
    sentText,
    swapped,
  }: {
    userMessage: ChatMessageItem;
    assistantMessage: ChatMessageItem;
    cueAdded: boolean;
    rateLimit?: DailyRateLimit;
    sentImages?: string[];
    sentText?: string;
    swapped?: boolean;
  }) => {
    const enrichedUserMsg: ChatMessageItem =
      sentImages && sentImages.length > 0
        ? {
            ...userMessage,
            imageDataUris: sentImages,
            imageCount: sentImages.length,
          }
        : userMessage;

    setMessages((prev) => [...prev, enrichedUserMsg, assistantMessage]);

    if (sentImages && sentImages.length > 0) {
      setSessionImagesByAssistantId((prev) => ({
        ...prev,
        [assistantMessage.id]: {
          images: sentImages,
          userText: sentText ?? "",
          swapped: Boolean(swapped),
        },
      }));
    }

    if (nextRateLimit) {
      setRateLimit(nextRateLimit);
    }

    if (cueAdded && activeProfileId) {
      const res = await fetch(`/api/cues?profileId=${activeProfileId}`);
      if (res.ok) {
        const data = await res.json();
        setCues(data.cues ?? []);
      }
    }
  };

  const handleOnboardingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = onboardingName.trim();
    if (!trimmed) {
      setOnboardingError("Please enter any name or nickname.");
      return;
    }
    setOnboardingSubmitting(true);
    setOnboardingError(null);
    try {
      await handleCreateProfile({
        nickname: trimmed,
        stage: onboardingStage,
        goal: onboardingGoal,
      });
      setOnboardingName("");
    } catch (err) {
      setOnboardingError(
        err instanceof Error ? err.message : "Could not create profile."
      );
    } finally {
      setOnboardingSubmitting(false);
    }
  };

  return (
    <div className="flex h-dvh overflow-hidden bg-[#FAF9F7] text-stone-900">
      <WorkspaceSidebar
        profiles={profiles}
        activeProfile={activeProfile}
        activeTab={activeTab}
        cuesCount={cues.length}
        userEmail={userEmail}
        signingOut={signingOut}
        rateLimit={rateLimit}
        vapidConfigured={health?.vapidConfigured ?? true}
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onCollapseDesktop={() => setDesktopSidebarOpen(false)}
        onSelectProfile={handleSelectProfile}
        onSelectTab={setActiveTab}
        onCreateProfile={handleCreateProfile}
        onUpdateProfile={handleUpdateProfile}
        onDeleteProfile={handleDeleteProfile}
        onSignOut={handleSignOut}
        onUnauthorized={handleUnauthorized}
        disabled={loadingInit}
      />

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Minimal Top Header */}
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-stone-200/80 bg-[#FAF9F7]/95 px-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (window.innerWidth < 768) {
                  setMobileSidebarOpen(true);
                } else {
                  setDesktopSidebarOpen((prev) => !prev);
                }
              }}
              aria-label="Toggle navigation sidebar"
              title="Toggle sidebar"
              className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900 transition-colors ${
                desktopSidebarOpen ? "md:hidden" : ""
              }`}
            >
              <PanelLeft className="h-4 w-4" />
            </button>

            {activeProfile ? (
              <div className="flex items-center gap-2 min-w-0">
                <h1 className="truncate text-sm font-semibold text-stone-900">
                  {activeProfile.nickname}
                </h1>
                <span className="shrink-0 rounded-lg border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-600">
                  {STAGE_LABELS[activeProfile.stage]}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <CueWiseLogo size="sm" />
                <h1 className="text-sm font-semibold text-stone-900">
                  Dilwise
                </h1>
              </div>
            )}
          </div>

          {activeProfile && !dbError && (
            <button
              type="button"
              onClick={() =>
                setActiveTab((prev) => (prev === "chat" ? "timeline" : "chat"))
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors"
            >
              {activeTab === "chat" ? (
                <>
                  <History className="h-3.5 w-3.5 text-stone-500" />
                  <span>Patterns ({cues.length})</span>
                </>
              ) : (
                <>
                  <MessageCircle className="h-3.5 w-3.5 text-rose-700" />
                  <span>Back to chat</span>
                </>
              )}
            </button>
          )}
        </header>

        {/* Workspace Content */}
        <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-3 sm:px-5">
          <InstallBanner />

          {health && !health.azureConfigured && !dbError && (
            <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="font-semibold">
                  Azure AI Foundry credentials not detected
                </p>
                <p className="mt-0.5 text-amber-800">
                  Missing{" "}
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                    {health.azureMissing.join(", ")}
                  </code>{" "}
                  in <code className="font-mono">.env</code>.
                </p>
              </div>
            </div>
          )}

          {loadingInit ? (
            <div className="flex flex-1 items-center justify-center py-16">
              <div className="flex items-center gap-2.5 text-sm text-stone-500">
                <Loader2 className="h-5 w-5 animate-spin text-rose-700" />
                <span>Loading workspace...</span>
              </div>
            </div>
          ) : dbError ? (
            <div className="my-8 rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-3">
              <div className="flex items-center gap-2.5 text-stone-900">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <Database className="h-5 w-5" />
                </div>
                <h2 className="text-base font-semibold">
                  PostgreSQL Connection Required
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-stone-600">{dbError}</p>
              <button
                type="button"
                onClick={handleRetryConnection}
                className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 transition-colors"
              >
                Retry Connection
              </button>
            </div>
          ) : !activeProfile ? (
            <div className="flex flex-1 items-center justify-center py-6">
              <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-5">
                <div className="flex items-center gap-3">
                  <CueWiseLogo size="md" />
                  <div>
                    <h2 className="text-base font-semibold text-stone-900">
                      Who are we reflecting on?
                    </h2>
                    <p className="text-xs text-stone-500">
                      Enter any name or nickname to start privately.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleOnboardingSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="onboarding-name"
                      className="block text-xs font-medium text-stone-700"
                    >
                      Name or Nickname
                    </label>
                    <input
                      id="onboarding-name"
                      type="text"
                      value={onboardingName}
                      onChange={(e) => setOnboardingName(e.target.value)}
                      placeholder="Any name or alias (e.g., Alex, Crush #1, Maya)"
                      maxLength={80}
                      className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                    />
                  </div>

                  <StagePillSelector
                    label="Relationship Stage"
                    value={onboardingStage}
                    onChange={setOnboardingStage}
                    disabled={onboardingSubmitting}
                  />

                  <GoalPillSelector
                    label="Your Current Goal"
                    value={onboardingGoal}
                    onChange={setOnboardingGoal}
                    disabled={onboardingSubmitting}
                  />

                  {onboardingError && (
                    <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {onboardingError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={onboardingSubmitting}
                    className="w-full rounded-xl bg-rose-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50 transition-colors"
                  >
                    {onboardingSubmitting ? "Creating..." : "Start Conversation"}
                  </button>
                </form>
              </div>
            </div>
          ) : loadingProfile ? (
            <div className="flex flex-1 items-center justify-center py-16">
              <Loader2 className="h-5 w-5 animate-spin text-rose-700" />
            </div>
          ) : activeTab === "chat" ? (
            <ChatInterface
              key={activeProfile.id}
              profile={activeProfile}
              messages={messages}
              rateLimit={rateLimit}
              groqConfigured={health?.groqConfigured ?? true}
              initialDraft={pendingDraft}
              sessionImagesByAssistantId={sessionImagesByAssistantId}
              onDraftConsumed={() => setPendingDraft("")}
              onRateLimitUpdate={setRateLimit}
              onUnauthorized={handleUnauthorized}
              onMessageSent={handleMessageSent}
            />
          ) : (
            <div className="flex-1 overflow-y-auto py-4">
              <TimelineView
                profileId={activeProfile.id}
                nickname={activeProfile.nickname}
                cues={cues}
                onCueAdded={(newCue) => setCues((prev) => [newCue, ...prev])}
                onCueDeleted={(cueId) =>
                  setCues((prev) => prev.filter((c) => c.id !== cueId))
                }
                onUnauthorized={handleUnauthorized}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
