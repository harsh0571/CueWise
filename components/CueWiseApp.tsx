"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Compass,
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
import { ProfileSwitcher } from "./ProfileSwitcher";
import { TimelineView } from "./TimelineView";

export function CueWiseApp() {
  const router = useRouter();
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [rateLimit, setRateLimit] = useState<DailyRateLimit | null>(null);
  const [signingOut, setSigningOut] = useState(false);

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
      setDbError("Unable to reach the CueWise backend.");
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
        if (active) setDbError("Unable to reach the CueWise backend.");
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
    <div className="min-h-dvh flex flex-col bg-[#FAF9F6] text-slate-900">
      {/* Top Header */}
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-[#FAF9F6]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-3xl px-4 py-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs">
                <Compass className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold tracking-tight text-slate-900">
                  CueWise
                </h1>
                <p className="text-[11px] text-slate-500 truncate">
                  Patterns over moments · Facts over assumptions
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {userEmail ? (
                <span
                  title={userEmail}
                  className="hidden sm:inline-flex max-w-[160px] truncate rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600"
                >
                  {userEmail}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
                  Private
                </span>
              )}

              {userEmail && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  title="Sign out"
                  className="inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-stone-100 hover:text-slate-900 disabled:opacity-50 transition-colors"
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
            <div className="flex rounded-xl border border-stone-200 bg-stone-100/80 p-1">
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === "chat"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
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
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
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
            <div className="flex items-center gap-2.5 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
              <span>Loading your private workspace...</span>
            </div>
          </div>
        ) : dbError ? (
          <div className="my-8 rounded-2xl border border-stone-200 bg-white p-6 shadow-xs space-y-3">
            <div className="flex items-center gap-2.5 text-slate-900">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Database className="h-5 w-5" />
              </div>
              <h2 className="text-base font-semibold">
                PostgreSQL Connection Required
              </h2>
            </div>
            <p className="text-sm leading-relaxed text-slate-600">{dbError}</p>
            <div className="rounded-xl bg-stone-50 p-3.5 text-xs text-slate-700 font-mono space-y-1">
              <p>1. Copy .env.example to .env</p>
              <p>2. Set DATABASE_URL=&quot;postgresql://...&quot;</p>
              <p>3. Run: npx prisma db push</p>
            </div>
            <button
              type="button"
              onClick={handleRetryConnection}
              className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 transition-colors"
            >
              Retry Connection
            </button>
          </div>
        ) : !activeProfile ? (
          <div className="my-8 rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 text-center shadow-xs space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
              <Compass className="h-6 w-6" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-lg font-semibold text-slate-900">
                Start with an anonymous profile
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Create a private profile using any nickname (like &ldquo;Alex&rdquo;
                or &ldquo;Crush #1&rdquo;), pick your current stage and goal,
                and explore behavioral patterns over time.
              </p>
            </div>
            <p className="text-xs text-slate-400">
              Click <strong>New Profile</strong> above to begin. You can wipe a
              profile and all its history anytime in one click.
            </p>
          </div>
        ) : loadingProfile ? (
          <div className="flex flex-1 items-center justify-center py-16">
            <Loader2 className="h-5 w-5 animate-spin text-teal-700" />
          </div>
        ) : activeTab === "chat" ? (
          <ChatInterface
            profile={activeProfile}
            messages={messages}
            rateLimit={rateLimit}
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
          />
        )}
      </main>
    </div>
  );
}
