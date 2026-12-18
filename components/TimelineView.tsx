"use client";

import { useMemo, useState } from "react";
import {
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  CUE_CATEGORIES,
  FLAG_TYPES,
  type FlagTypeValue,
} from "@/lib/schemas";
import type { CueItem } from "@/lib/types";

interface TimelineViewProps {
  profileId: string;
  nickname: string;
  cues: CueItem[];
  onCueAdded: (cue: CueItem) => void;
  onCueDeleted: (cueId: string) => void;
}

const FLAG_META: Record<
  FlagTypeValue,
  {
    label: string;
    badge: string;
    border: string;
    Icon: typeof CheckCircle2;
  }
> = {
  GREEN: {
    label: "Green Flag",
    badge: "bg-emerald-50 text-emerald-800 border-emerald-200",
    border: "border-l-emerald-500",
    Icon: CheckCircle2,
  },
  YELLOW: {
    label: "Yellow Flag",
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    border: "border-l-amber-500",
    Icon: AlertTriangle,
  },
  RED: {
    label: "Red Flag",
    badge: "bg-red-50 text-red-800 border-red-300",
    border: "border-l-red-600",
    Icon: AlertOctagon,
  },
};

export function TimelineView({
  profileId,
  nickname,
  cues,
  onCueAdded,
  onCueDeleted,
}: TimelineViewProps) {
  const [filter, setFilter] = useState<"ALL" | FlagTypeValue>("ALL");
  const [showAddForm, setShowAddForm] = useState(false);
  const [summary, setSummary] = useState("");
  const [flagType, setFlagType] = useState<FlagTypeValue>("YELLOW");
  const [category, setCategory] = useState<string>("Consistency");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const counts = { GREEN: 0, YELLOW: 0, RED: 0 };
    const categoryCounts = new Map<string, number>();

    for (const cue of cues) {
      counts[cue.flagType] += 1;
      categoryCounts.set(
        cue.category,
        (categoryCounts.get(cue.category) ?? 0) + 1
      );
    }

    const topCategories = Array.from(categoryCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 4);

    return { counts, topCategories };
  }, [cues]);

  const filteredCues = useMemo(() => {
    if (filter === "ALL") return cues;
    return cues.filter((c) => c.flagType === filter);
  }, [cues, filter]);

  const handleAddCue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!summary.trim()) {
      setError("Please describe the observed behavior.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/cues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileId,
          summary: summary.trim(),
          flagType,
          category,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Could not save cue.");
      }
      onCueAdded(data.cue);
      setSummary("");
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save cue.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cueId: string) => {
    const response = await fetch(`/api/cues/${cueId}`, { method: "DELETE" });
    if (response.ok) {
      onCueDeleted(cueId);
    }
  };

  return (
    <div className="py-4 space-y-4">
      {/* Pattern Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-center">
          <p className="text-xl font-bold text-emerald-800">
            {stats.counts.GREEN}
          </p>
          <p className="text-[11px] font-medium text-emerald-700">Green Flags</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3 text-center">
          <p className="text-xl font-bold text-amber-800">
            {stats.counts.YELLOW}
          </p>
          <p className="text-[11px] font-medium text-amber-700">Yellow Flags</p>
        </div>
        <div className="rounded-2xl border border-red-300 bg-red-50/70 p-3 text-center">
          <p className="text-xl font-bold text-red-700">{stats.counts.RED}</p>
          <p className="text-[11px] font-medium text-red-700">Red Flags</p>
        </div>
      </div>

      {/* Recurring Themes */}
      {stats.topCategories.length > 0 && (
        <div className="rounded-2xl border border-rose-100 bg-white p-3.5 shadow-xs space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#735562]">
            Recurring Themes for {nickname}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {stats.topCategories.map((theme) => (
              <span
                key={theme.name}
                className="rounded-full border border-rose-100 bg-rose-50/60 px-2.5 py-1 text-xs font-medium text-[#2A161F]"
              >
                {theme.name} · {theme.count}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Controls: Filter + Manual Log */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", ...FLAG_TYPES] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                filter === item
                  ? "bg-rose-600 text-white shadow-2xs"
                  : "border border-rose-100 bg-white text-[#735562] hover:bg-rose-50"
              }`}
            >
              {item === "ALL" ? `All (${cues.length})` : FLAG_META[item].label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100/80 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Log Cue
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddCue}
          className="rounded-2xl border border-rose-100 bg-white p-4 shadow-xs space-y-3"
        >
          <p className="text-xs font-semibold text-[#2A161F]">
            Log an objective behavioral cue
          </p>
          <textarea
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="e.g., Followed through on Sunday plans and checked in before arriving."
            className="w-full rounded-xl border border-rose-100 bg-[#FFFBFB] px-3 py-2 text-sm text-[#2A161F] focus:border-rose-400 focus:bg-white focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={flagType}
              onChange={(e) => setFlagType(e.target.value as FlagTypeValue)}
              className="rounded-xl border border-rose-100 bg-[#FFFBFB] px-3 py-2 text-xs text-[#2A161F] focus:border-rose-400 focus:outline-none"
            >
              {FLAG_TYPES.map((f) => (
                <option key={f} value={f}>
                  {FLAG_META[f].label}
                </option>
              ))}
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-xl border border-rose-100 bg-[#FFFBFB] px-3 py-2 text-xs text-[#2A161F] focus:border-rose-400 focus:outline-none"
            >
              {CUE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-rose-100 px-3 py-1.5 text-xs text-[#735562] hover:bg-rose-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-gradient-to-r from-rose-500 to-pink-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:from-rose-600 hover:to-pink-700 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Cue"}
            </button>
          </div>
        </form>
      )}

      {/* Chronological Cue List */}
      {filteredCues.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-rose-200 bg-white/80 p-8 text-center space-y-2">
          <CalendarClock className="mx-auto h-7 w-7 text-rose-400" />
          <p className="text-sm font-medium text-[#2A161F]">
            No behavioral cues logged yet
          </p>
          <p className="text-xs text-[#735562]">
            Cues are extracted automatically when you chat with CueWise, or you
            can log one manually above.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredCues.map((cue) => {
            const meta = FLAG_META[cue.flagType];
            const Icon = meta.Icon;
            const dateStr = new Date(cue.occurredAt).toLocaleDateString(
              undefined,
              { month: "short", day: "numeric", year: "numeric" }
            );
            return (
              <div
                key={cue.id}
                className={`rounded-2xl border border-rose-100 border-l-4 ${meta.border} bg-white p-3.5 shadow-xs`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
                      >
                        <Icon className="h-3 w-3" />
                        {meta.label}
                      </span>
                      <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-[#735562]">
                        {cue.category}
                      </span>
                      <span className="text-[11px] text-[#735562]/80">
                        {dateStr}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-[#2A161F]">
                      {cue.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(cue.id)}
                    aria-label="Delete cue"
                    className="rounded-lg p-1.5 text-rose-300 hover:bg-red-50 hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
