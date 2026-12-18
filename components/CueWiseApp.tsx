"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Database,
  History,
  Loader2,
  LogOut,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import type {
  RelationshipStageValue,
  UserGoalValue,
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
import { FeedbackModalTrigger } from "./FeedbackModal";
import { InstallBanner } from "./InstallBanner";
import { PENDING_DRAFT_STORAGE_KEY } from "./LandingDemo";
import { NotificationToggle } from "./NotificationToggle";
import { PrivacyModalTrigger } from "./PrivacyModal";
import { ProfileSwitcher } from "./ProfileSwitcher";
import { TimelineView } from "./TimelineView";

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
  }: {
    userMessage: ChatMessageItem;
    assistantMessage: ChatMessageItem;
    cueAdded: boolean;
    rateLimit?: DailyRateLimit;
  }) => {
    setMessages((prev) => [...prev, userMessage, assistantMessage]);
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

  return (
    <div className="min-h-dvh flex flex-col bg-[#FFFBFB] text-[#2A161F]">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-rose-100 bg-[#FFFBFB]/90 backdrop-blur-md">
        <div className="mx-auto max-w-3xl px-4 py-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <CueWiseLogo size="md" />
              <div className="min-w-0">
                <h1 className="text-base font-bold tracking-tight text-[#2A161F]">
                  Dilwise
                </h1>
                <p className="text-[11px] text-[#735562] truncate">
                  Patterns over moments · Facts over assumptions
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <FeedbackModalTrigger onUnauthorized={handleUnauthorized} />

              <NotificationToggle
                vapidConfigured={health?.vapidConfigured ?? true}
                onUnauthorized={handleUnauthorized}
              />

              <PrivacyModalTrigger
                className="inline-flex items-center gap-1 rounded-full border border-rose-100 bg-white px-2.5 py-1 text-[11px] font-medium text-[#735562] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-rose-500" />
                <span>Private</span>
              </PrivacyModalTrigger>

              {userEmail && (
                <span
                  title={userEmail}
                  className="hidden sm:inline-flex max-w-[150px] truncate rounded-full border border-rose-100 bg-white px-2.5 py-1 text-[11px] font-medium text-[#735562]"
                >
                  {userEmail}
                </span>
              )}

              {userEmail && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  title="Sign out"
                  className="inline-flex items-center gap-1 rounded-full border border-rose-100 bg-white px-2.5 py-1 text-[11px] font-medium text-[#735562] hover:bg-rose-50 hover:text-[#2A161F] disabled:opacity-50 transition-colors"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
                </button>
              )}
            </div>
          </div>

          {!dbError && (
            <ProfileSwitcher
              profiles={profiles}
              activeProfile={activeProfile}
              onSelectProfile={handleSelectProfile}
              onCreateProfile={handleCreateProfile}
              onUpdateProfile={handleUpdateProfile}
              onDeleteProfile={handleDeleteProfile}
              disabled={loadingInit}
            />
          )}

          {activeProfile && !dbError && (
            <div className="flex rounded-xl border border-rose-100 bg-rose-50/60 p-1">
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "chat"
                    ? "bg-white text-[#2A161F] shadow-xs"
                    : "text-[#735562] hover:text-[#2A161F]"
                }`}
              >
                <MessageCircle className="h-3.5 w-3.5" />
                <span>Guided Chat</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("timeline")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "timeline"
                    ? "bg-white text-[#2A161F] shadow-xs"
                    : "text-[#735562] hover:text-[#2A161F]"
                }`}
              >
                <History className="h-3.5 w-3.5" />
                <span>Timeline / Patterns ({cues.length})</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-4">
        <InstallBanner />

        {health && !health.azureConfigured && !dbError && (
          <div className="mt-3 flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900">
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
                in <code className="font-mono">.env</code>. You can still manage
                profiles and log manual timeline cues, and AI analysis will
                activate once credentials are added.
              </p>
            </div>
          </div>
        )}

        {loadingInit ? (
          <div className="flex flex-1 items-center justify-center py-16">
            <div className="flex items-center gap-2.5 text-sm text-[#735562]">
              <Loader2 className="h-5 w-5 animate-spin text-rose-600" />
              <span>Loading your private workspace...</span>
            </div>
          </div>
        ) : dbError ? (
          <div className="my-8 rounded-2xl border border-rose-100 bg-white p-6 shadow-xs space-y-3">
            <div className="flex items-center gap-2.5 text-[#2A161F]">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Database className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold">
                PostgreSQL Connection Required
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-[#735562]">{dbError}</p>
            <div className="rounded-xl bg-[#FFFBFB] border border-rose-100 p-3.5 text-xs text-[#2A161F] font-mono space-y-1">
              <p>1. Copy .env.example to .env</p>
              <p>2. Set DATABASE_URL=&quot;postgresql://...&quot;</p>
              <p>3. Run: npx prisma db push</p>
            </div>
            <button
              type="button"
              onClick={handleRetryConnection}
              className="rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-4 py-2 text-xs font-semibold text-white hover:from-rose-600 hover:to-pink-700 transition-all"
            >
              Retry Connection
            </button>
          </div>
        ) : !activeProfile ? (
          <div className="my-8 rounded-3xl border border-rose-100 bg-white p-6 sm:p-8 text-center shadow-xs space-y-4">
            <div className="flex justify-center">
              <CueWiseLogo size="lg" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg font-semibold text-[#2A161F]">
                Start with an anonymous profile
              </h2>
              <p className="text-sm leading-relaxed text-[#735562]">
                Create a private profile using any nickname (like &ldquo;Alex&rdquo;
                or &ldquo;Crush #1&rdquo;), pick your current stage and goal,
                and explore behavioral patterns over time.
              </p>
            </div>
            <p className="text-xs text-[#735562]/80">
              Click <strong>New Profile</strong> above to begin. You can wipe a
              profile and all its history anytime in one click.
            </p>
          </div>
        ) : loadingProfile ? (
          <div className="flex flex-1 items-center justify-center py-16">
            <Loader2 className="h-5 w-5 animate-spin text-rose-600" />
          </div>
        ) : activeTab === "chat" ? (
          <ChatInterface
            key={activeProfile.id}
            profile={activeProfile}
            messages={messages}
            rateLimit={rateLimit}
            groqConfigured={health?.groqConfigured ?? true}
            initialDraft={pendingDraft}
            onDraftConsumed={() => setPendingDraft("")}
            onRateLimitUpdate={setRateLimit}
            onUnauthorized={handleUnauthorized}
            onMessageSent={handleMessageSent}
          />
        ) : (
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
        )}
      </main>
    </div>
  );
}
