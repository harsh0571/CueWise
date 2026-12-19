"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import {
  History,
  LogOut,
  MessageCircle,
  PanelLeftClose,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import {
  STAGE_LABELS,
  type RelationshipStageValue,
  type UserGoalValue,
} from "@/lib/schemas";
import type { DailyRateLimit, ProfileSummary } from "@/lib/types";
import { CueWiseLogo } from "./CueWiseLogo";
import { FeedbackModalTrigger } from "./FeedbackModal";
import { NotificationToggle } from "./NotificationToggle";
import { PrivacyModalTrigger } from "./PrivacyModal";
import { GoalPillSelector, StagePillSelector } from "./StagePillSelector";

interface WorkspaceSidebarProps {
  profiles: ProfileSummary[];
  activeProfile: ProfileSummary | null;
  activeTab: "chat" | "timeline";
  cuesCount: number;
  userEmail: string | null;
  signingOut: boolean;
  rateLimit: DailyRateLimit | null;
  vapidConfigured: boolean;
  desktopOpen: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onCollapseDesktop: () => void;
  onSelectProfile: (profileId: string) => void;
  onSelectTab: (tab: "chat" | "timeline") => void;
  onCreateProfile: (input: {
    nickname: string;
    stage: RelationshipStageValue;
    goal: UserGoalValue;
  }) => Promise<void>;
  onUpdateProfile: (
    id: string,
    input: {
      nickname: string;
      stage: RelationshipStageValue;
      goal: UserGoalValue;
    }
  ) => Promise<void>;
  onDeleteProfile: (id: string) => Promise<void>;
  onSignOut: () => void;
  onUnauthorized: () => void;
  disabled?: boolean;
}

export function WorkspaceSidebar({
  profiles,
  activeProfile,
  activeTab,
  cuesCount,
  userEmail,
  signingOut,
  rateLimit,
  vapidConfigured,
  desktopOpen,
  mobileOpen,
  onCloseMobile,
  onCollapseDesktop,
  onSelectProfile,
  onSelectTab,
  onCreateProfile,
  onUpdateProfile,
  onDeleteProfile,
  onSignOut,
  onUnauthorized,
  disabled,
}: WorkspaceSidebarProps) {
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingProfile, setEditingProfile] = useState<ProfileSummary | null>(
    null
  );
  const [confirmDeleteProfile, setConfirmDeleteProfile] =
    useState<ProfileSummary | null>(null);

  const [nickname, setNickname] = useState("");
  const [stage, setStage] = useState<RelationshipStageValue>("TALKING_STAGE");
  const [goal, setGoal] = useState<UserGoalValue>("SEEK_CLARITY");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditingProfile(null);
    setNickname("");
    setStage("TALKING_STAGE");
    setGoal("SEEK_CLARITY");
    setFormError(null);
    setModalMode("create");
  };

  const openEditModal = (target: ProfileSummary) => {
    setEditingProfile(target);
    setNickname(target.nickname);
    setStage(target.stage);
    setGoal(target.goal);
    setFormError(null);
    setModalMode("edit");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setFormError("Please enter any name or nickname.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (modalMode === "create") {
        await onCreateProfile({ nickname: trimmed, stage, goal });
      } else if (modalMode === "edit" && editingProfile) {
        await onUpdateProfile(editingProfile.id, {
          nickname: trimmed,
          stage,
          goal,
        });
      }
      setModalMode(null);
      onCloseMobile();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not save profile."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteProfile) return;
    setSubmitting(true);
    try {
      await onDeleteProfile(confirmDeleteProfile.id);
      setConfirmDeleteProfile(null);
      onCloseMobile();
    } finally {
      setSubmitting(false);
    }
  };

  const sidebarBody = (
    <div className="flex h-full w-72 flex-col bg-[#F4F2EE] text-stone-900">
      {/* Sidebar Header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-stone-200/80 px-3.5">
        <div className="flex items-center gap-2.5">
          <CueWiseLogo size="sm" />
          <span className="text-sm font-semibold tracking-tight text-stone-900">
            Dilwise
          </span>
        </div>

        <button
          type="button"
          onClick={onCollapseDesktop}
          aria-label="Collapse sidebar"
          title="Collapse sidebar"
          className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/60 hover:text-stone-900 transition-colors"
        >
          <PanelLeftClose className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close sidebar"
          className="inline-flex md:hidden h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-200/60 hover:text-stone-900 transition-colors"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* New Profile Action */}
      <div className="p-3">
        <button
          type="button"
          onClick={openCreateModal}
          disabled={disabled}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-medium text-stone-800 shadow-2xs hover:bg-stone-50 disabled:opacity-50 transition-colors"
        >
          <Plus className="h-3.5 w-3.5 text-rose-700" />
          <span>New person / profile</span>
        </button>
      </div>

      {/* View Switcher & Saved Profiles */}
      <div className="flex-1 overflow-y-auto px-3 pb-3 space-y-5">
        {activeProfile && (
          <div className="space-y-1">
            <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-stone-500">
              Workspace
            </p>
            <button
              type="button"
              onClick={() => {
                onSelectTab("chat");
                onCloseMobile();
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors ${
                activeTab === "chat"
                  ? "bg-white text-stone-900 shadow-2xs border border-stone-200/80"
                  : "text-stone-600 hover:bg-stone-200/50 hover:text-stone-900"
              }`}
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Conversation</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSelectTab("timeline");
                onCloseMobile();
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors ${
                activeTab === "timeline"
                  ? "bg-white text-stone-900 shadow-2xs border border-stone-200/80"
                  : "text-stone-600 hover:bg-stone-200/50 hover:text-stone-900"
              }`}
            >
              <span className="flex items-center gap-2.5">
                <History className="h-3.5 w-3.5 shrink-0" />
                <span>Patterns &amp; Timeline</span>
              </span>
              <span className="rounded-md bg-stone-200/70 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700 tabular-nums">
                {cuesCount}
              </span>
            </button>
          </div>
        )}

        <div className="space-y-1.5">
          <p className="px-2 text-[11px] font-medium uppercase tracking-wider text-stone-500">
            Saved Profiles
          </p>
          {profiles.length === 0 ? (
            <p className="px-2 py-1.5 text-xs text-stone-500">
              No saved profiles yet.
            </p>
          ) : (
            <div className="space-y-1">
              {profiles.map((p) => {
                const isActive = activeProfile?.id === p.id;
                return (
                  <div
                    key={p.id}
                    className={`group flex items-center gap-1 rounded-xl px-2.5 py-2 transition-colors ${
                      isActive
                        ? "bg-white border border-stone-200/80 shadow-2xs"
                        : "hover:bg-stone-200/50"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectProfile(p.id);
                        onCloseMobile();
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <p className="truncate text-xs font-medium text-stone-900">
                        {p.nickname}
                      </p>
                      <p className="truncate text-[11px] text-stone-500">
                        {STAGE_LABELS[p.stage]}
                        {p._count ? ` · ${p._count.messages} msgs` : ""}
                      </p>
                    </button>

                    <div
                      className={`flex items-center gap-0.5 shrink-0 ${
                        isActive
                          ? "opacity-100"
                          : "opacity-0 group-hover:opacity-100 focus-within:opacity-100"
                      } transition-opacity`}
                    >
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        title={`Edit ${p.nickname}`}
                        aria-label={`Edit ${p.nickname}`}
                        className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteProfile(p)}
                        title={`Delete ${p.nickname} & wipe history`}
                        aria-label={`Delete ${p.nickname}`}
                        className="rounded-lg p-1.5 text-stone-500 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Consolidated Secondary Controls Footer */}
      <div className="shrink-0 border-t border-stone-200/80 p-3 space-y-1.5">
        {rateLimit && (
          <div className="flex items-center justify-between px-2 py-1 text-[11px] text-stone-500">
            <span>Daily limit</span>
            <span
              className={`font-medium tabular-nums ${
                rateLimit.remaining <= 3 ? "text-amber-700" : "text-stone-700"
              }`}
            >
              {rateLimit.remaining} / {rateLimit.limit} left
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-1">
          <PrivacyModalTrigger className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-200/50 hover:text-stone-900 transition-colors cursor-pointer">
            <ShieldCheck className="h-3.5 w-3.5 text-stone-500" />
            <span>Anonymous &amp; Private</span>
          </PrivacyModalTrigger>

          <NotificationToggle
            vapidConfigured={vapidConfigured}
            onUnauthorized={onUnauthorized}
            variant="sidebar"
          />

          <FeedbackModalTrigger
            onUnauthorized={onUnauthorized}
            variant="sidebar"
          />
        </div>

        {userEmail && (
          <div className="flex items-center justify-between gap-2 border-t border-stone-200/70 pt-2 px-1">
            <span
              title={userEmail}
              className="truncate text-[11px] text-stone-500"
            >
              {userEmail}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              disabled={signingOut}
              title="Sign out"
              className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-stone-600 hover:bg-stone-200/60 hover:text-stone-900 disabled:opacity-50 transition-colors"
            >
              <LogOut className="h-3 w-3" />
              <span>{signingOut ? "..." : "Sign out"}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden md:block shrink-0 overflow-hidden transition-[width] duration-200 border-r border-stone-200 ${
          desktopOpen ? "w-72" : "w-0 border-r-0"
        }`}
      >
        {sidebarBody}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
        >
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-stone-900/35 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 h-full max-w-[85vw] border-r border-stone-200 shadow-xl">
            {sidebarBody}
          </aside>
        </div>
      )}

      {/* Create / Edit Profile Modal */}
      {modalMode &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => !submitting && setModalMode(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-[1px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-stone-900">
                  {modalMode === "create"
                    ? "New Person / Profile"
                    : "Edit Relationship Context"}
                </h2>
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  aria-label="Close modal"
                  className="rounded-xl p-1 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-stone-500">
                Enter any name, initials, or alias you like.
              </p>

              <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                <div>
                  <label
                    htmlFor="profile-name-input"
                    className="block text-xs font-medium text-stone-700"
                  >
                    Name or Nickname
                  </label>
                  <input
                    id="profile-name-input"
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Any name or alias (e.g., Alex, Crush #1, Maya)"
                    maxLength={80}
                    autoFocus
                    className="mt-1.5 w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500/15"
                  />
                </div>

                <StagePillSelector
                  label="Relationship Stage"
                  value={stage}
                  onChange={setStage}
                  disabled={submitting}
                />

                <GoalPillSelector
                  label="Your Current Goal"
                  value={goal}
                  onChange={setGoal}
                  disabled={submitting}
                />

                {formError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {formError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setModalMode(null)}
                    className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50 transition-colors"
                  >
                    {submitting
                      ? "Saving..."
                      : modalMode === "create"
                        ? "Create Profile"
                        : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}

      {/* Confirm Delete & Wipe History Modal */}
      {confirmDeleteProfile &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => !submitting && setConfirmDeleteProfile(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/40 p-4 backdrop-blur-[1px]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-4"
            >
              <div className="space-y-1.5">
                <h2 className="text-base font-semibold text-stone-900">
                  Delete Profile &amp; Wipe History?
                </h2>
                <p className="text-xs leading-relaxed text-stone-600">
                  This permanently deletes{" "}
                  <span className="font-semibold text-stone-900">
                    {confirmDeleteProfile.nickname}
                  </span>
                  , all messages, and all logged behavioral cues. This cannot
                  be undone.
                </p>
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteProfile(null)}
                  disabled={submitting}
                  className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                >
                  Keep Profile
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={submitting}
                  className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                >
                  {submitting ? "Wiping..." : "Delete & Wipe"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
