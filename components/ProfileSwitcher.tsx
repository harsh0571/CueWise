"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import {
  ChevronDown,
  Pencil,
  Plus,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import {
  GOAL_LABELS,
  RELATIONSHIP_STAGES,
  STAGE_LABELS,
  USER_GOALS,
  type RelationshipStageValue,
  type UserGoalValue,
} from "@/lib/schemas";
import type { ProfileSummary } from "@/lib/types";

interface ProfileSwitcherProps {
  profiles: ProfileSummary[];
  activeProfile: ProfileSummary | null;
  onSelectProfile: (profileId: string) => void;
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
  disabled?: boolean;
}

export function ProfileSwitcher({
  profiles,
  activeProfile,
  onSelectProfile,
  onCreateProfile,
  onUpdateProfile,
  onDeleteProfile,
  disabled,
}: ProfileSwitcherProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const [nickname, setNickname] = useState("");
  const [stage, setStage] = useState<RelationshipStageValue>("TALKING_STAGE");
  const [goal, setGoal] = useState<UserGoalValue>("SEEK_CLARITY");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateModal = () => {
    setNickname("");
    setStage("TALKING_STAGE");
    setGoal("SEEK_CLARITY");
    setFormError(null);
    setMenuOpen(false);
    setModalMode("create");
  };

  const openEditModal = () => {
    if (!activeProfile) return;
    setNickname(activeProfile.nickname);
    setStage(activeProfile.stage);
    setGoal(activeProfile.goal);
    setFormError(null);
    setMenuOpen(false);
    setModalMode("edit");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setFormError("Please enter an anonymous nickname.");
      return;
    }

    setSubmitting(true);
    setFormError(null);
    try {
      if (modalMode === "create") {
        await onCreateProfile({ nickname: trimmed, stage, goal });
      } else if (modalMode === "edit" && activeProfile) {
        await onUpdateProfile(activeProfile.id, {
          nickname: trimmed,
          stage,
          goal,
        });
      }
      setModalMode(null);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not save profile."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!activeProfile) return;
    setSubmitting(true);
    try {
      await onDeleteProfile(activeProfile.id);
      setConfirmDeleteOpen(false);
      setMenuOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            disabled={disabled}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 text-left shadow-xs hover:bg-stone-50 disabled:opacity-50 transition-colors"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <UserRound className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              {activeProfile ? (
                <div className="flex items-center gap-2">
                  <span className="max-w-[130px] sm:max-w-[180px] truncate text-sm font-semibold text-slate-900">
                    {activeProfile.nickname}
                  </span>
                  <span className="hidden sm:inline-flex rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {STAGE_LABELS[activeProfile.stage]}
                  </span>
                </div>
              ) : (
                <span className="text-sm font-medium text-slate-600">
                  Select or create profile
                </span>
              )}
              {activeProfile && (
                <p className="text-[11px] text-slate-500 truncate">
                  Goal: {GOAL_LABELS[activeProfile.goal]}
                </p>
              )}
            </div>
            <ChevronDown className="h-4 w-4 text-slate-400" />
          </button>

          {menuOpen && (
            <div className="absolute left-0 z-30 mt-2 w-72 rounded-2xl border border-stone-200 bg-white p-2 shadow-lg">
              <div className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Anonymous Profiles
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1">
                {profiles.length === 0 ? (
                  <p className="px-2.5 py-2 text-xs text-slate-500">
                    No profiles yet. Create one to start tracking cues.
                  </p>
                ) : (
                  profiles.map((p) => {
                    const isActive = activeProfile?.id === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onSelectProfile(p.id);
                          setMenuOpen(false);
                        }}
                        className={`w-full rounded-xl px-2.5 py-2 text-left transition-colors ${
                          isActive
                            ? "bg-teal-50 text-teal-900"
                            : "hover:bg-stone-50 text-slate-700"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate">
                            {p.nickname}
                          </span>
                          <span className="text-[11px] text-slate-500 shrink-0">
                            {STAGE_LABELS[p.stage]}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate">
                          {GOAL_LABELS[p.goal]}
                        </p>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="mt-2 border-t border-stone-100 pt-2 space-y-1">
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-teal-700 hover:bg-teal-50 transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  New Anonymous Profile
                </button>
                {activeProfile && (
                  <>
                    <button
                      type="button"
                      onClick={openEditModal}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-stone-100 transition-colors"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit Stage / Goal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setConfirmDeleteOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete Profile &amp; Wipe History
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={openCreateModal}
            disabled={disabled}
            className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Profile</span>
          </button>

          {activeProfile && (
            <button
              type="button"
              onClick={() => setConfirmDeleteOpen(true)}
              disabled={disabled}
              title="Delete Profile & Wipe History"
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-2.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Wipe History</span>
            </button>
          )}
        </div>
      </div>

      {/* Create / Edit Profile Modal (portaled outside sticky backdrop-blur header) */}
      {modalMode &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => setModalMode(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-stone-200 bg-white p-5 shadow-xl"
            >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">
                {modalMode === "create"
                  ? "Create Anonymous Profile"
                  : "Update Relationship Context"}
              </h2>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-stone-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Use an alias or initials (e.g., &ldquo;Alex&rdquo; or &ldquo;Crush #1&rdquo;) to keep things private.
            </p>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Anonymous Nickname
                </label>
                <input
                  type="text"
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="e.g., Alex or Crush #1"
                  maxLength={40}
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Relationship Stage
                </label>
                <select
                  value={stage}
                  onChange={(e) =>
                    setStage(e.target.value as RelationshipStageValue)
                  }
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                >
                  {RELATIONSHIP_STAGES.map((s) => (
                    <option key={s} value={s}>
                      {STAGE_LABELS[s]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Your Current Goal
                </label>
                <select
                  value={goal}
                  onChange={(e) => setGoal(e.target.value as UserGoalValue)}
                  className="mt-1.5 w-full rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
                >
                  {USER_GOALS.map((g) => (
                    <option key={g} value={g}>
                      {GOAL_LABELS[g]}
                    </option>
                  ))}
                </select>
              </div>

              {formError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalMode(null)}
                  className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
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
      {confirmDeleteOpen &&
        activeProfile &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            onClick={() => !submitting && setConfirmDeleteOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-rose-200 bg-white p-5 shadow-xl space-y-4"
            >
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-slate-900">
                Delete Profile &amp; Wipe History?
              </h2>
              <p className="text-xs leading-relaxed text-slate-600">
                This will permanently delete{" "}
                <span className="font-semibold text-slate-900">
                  {activeProfile.nickname}
                </span>
                , all chat messages, and all logged behavioral cues from the
                database. This action cannot be undone.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                disabled={submitting}
                className="rounded-xl border border-stone-200 px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-stone-50"
              >
                Keep Profile
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={submitting}
                className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {submitting ? "Wiping..." : "Delete & Wipe"}
              </button>
            </div>
          </div>
        </div>,
          document.body
        )}
    </div>
  );
}
