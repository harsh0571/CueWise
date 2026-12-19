"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  AlertCircle,
  AlertOctagon,
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Target,
  Trash2,
  TrendingUp,
} from "lucide-react";
import {
  CUE_CATEGORIES,
  FLAG_TYPES,
  PatternInsightSchema,
  type FlagTypeValue,
  type PatternInsightResponse,
} from "@/lib/schemas";
import type { CueItem } from "@/lib/types";

interface TimelineViewProps {
  profileId: string;
  nickname: string;
  cues: CueItem[];
  onCueAdded: (cue: CueItem) => void;
  onCueDeleted: (cueId: string) => void;
  onUnauthorized?: () => void;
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

const INSIGHT_CACHE_EVENT = "dilwise-insight-cache";

function getCacheKey(profileId: string, cueCount: number): string {
  return `dilwise_insight_${profileId}_${cueCount}`;
}

function getLegacyCacheKey(profileId: string, cueCount: number): string {
  return `cuewise_insight_${profileId}_${cueCount}`;
}

function subscribeToInsightCache(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(INSIGHT_CACHE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(INSIGHT_CACHE_EVENT, callback);
  };
}

function readInsightSnapshot(profileId: string, cueCount: number): string | null {
  if (typeof window === "undefined") return null;
  try {
    const exactRaw =
      window.localStorage.getItem(getCacheKey(profileId, cueCount)) ||
      window.localStorage.getItem(getLegacyCacheKey(profileId, cueCount));
    if (exactRaw) {
      return `exact:${exactRaw}`;
    }

    const prefixes = [
      `dilwise_insight_${profileId}_`,
      `cuewise_insight_${profileId}_`,
    ];
    let bestCount = -1;
    let bestRaw: string | null = null;
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const matchedPrefix = prefixes.find((p) => key.startsWith(p));
      if (!matchedPrefix) continue;
      const suffix = key.slice(matchedPrefix.length);
      const countNum = Number.parseInt(suffix, 10);
      if (Number.isFinite(countNum) && countNum > bestCount) {
        const val = window.localStorage.getItem(key);
        if (val) {
          bestCount = countNum;
          bestRaw = val;
        }
      }
    }

    return bestRaw ? `stale:${bestRaw}` : null;
  } catch {
    return null;
  }
}

export function TimelineView({
  profileId,
  nickname,
  cues,
  onCueAdded,
  onCueDeleted,
  onUnauthorized,
}: TimelineViewProps) {
  const [filter, setFilter] = useState<"ALL" | FlagTypeValue>("ALL");
  const [showAddForm, setShowAddForm] = useState(false);
  const [summary, setSummary] = useState("");
  const [flagType, setFlagType] = useState<FlagTypeValue>("YELLOW");
  const [category, setCategory] = useState<string>("Consistency");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [generatingInsight, setGeneratingInsight] = useState(false);
  const [insightError, setInsightError] = useState<string | null>(null);

  const cachedSnapshot = useSyncExternalStore(
    subscribeToInsightCache,
    () => readInsightSnapshot(profileId, cues.length),
    () => null
  );

  const cachedInsightState = useMemo<{
    insight: PatternInsightResponse | null;
    isStale: boolean;
  }>(() => {
    if (!cachedSnapshot) return { insight: null, isStale: false };
    const isStale = cachedSnapshot.startsWith("stale:");
    const rawJson = cachedSnapshot.slice(
      isStale ? "stale:".length : "exact:".length
    );
    try {
      const parsed = PatternInsightSchema.safeParse(JSON.parse(rawJson));
      if (parsed.success) {
        return { insight: parsed.data, isStale };
      }
    } catch {
      // Ignore malformed cached JSON
    }
    return { insight: null, isStale: false };
  }, [cachedSnapshot]);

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

    const total = cues.length;
    const pct = {
      GREEN: total > 0 ? Math.round((counts.GREEN / total) * 100) : 0,
      YELLOW: total > 0 ? Math.round((counts.YELLOW / total) * 100) : 0,
      RED: total > 0 ? Math.round((counts.RED / total) * 100) : 0,
    };

    const topCategories = Array.from(categoryCounts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    let statusPill: { label: string; style: string };
    if (total < 3) {
      statusPill = {
        label: "Building baseline",
        style: "border-stone-200 bg-stone-50 text-stone-700",
      };
    } else if (
      counts.RED >= 2 ||
      (counts.RED >= 1 && (counts.YELLOW + counts.RED) / total >= 0.5) ||
      (counts.YELLOW + counts.RED) / total >= 0.7
    ) {
      statusPill = {
        label: "Worth a closer look",
        style: "border-red-200 bg-red-50 text-red-700",
      };
    } else if (counts.RED === 0 && counts.GREEN / total >= 0.65) {
      statusPill = {
        label: "Steady signals",
        style: "border-emerald-200 bg-emerald-50 text-emerald-800",
      };
    } else {
      statusPill = {
        label: "Mixed signals",
        style: "border-amber-200 bg-amber-50 text-amber-800",
      };
    }

    return { counts, pct, total, topCategories, statusPill };
  }, [cues]);

  const filteredCues = useMemo(() => {
    if (filter === "ALL") return cues;
    return cues.filter((c) => c.flagType === filter);
  }, [cues, filter]);

  const handleGenerateInsight = async () => {
    if (cues.length < 3 || generatingInsight) return;

    setGeneratingInsight(true);
    setInsightError(null);

    try {
      const response = await fetch("/api/cues/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileId }),
      });

      if (response.status === 401) {
        onUnauthorized?.();
        return;
      }

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Unable to generate pattern insight.");
      }

      const parsed = PatternInsightSchema.parse(data.insight);
      const cacheKey = getCacheKey(profileId, cues.length);
      window.localStorage.setItem(cacheKey, JSON.stringify(parsed));
      window.dispatchEvent(new Event(INSIGHT_CACHE_EVENT));
    } catch (err) {
      setInsightError(
        err instanceof Error ? err.message : "Failed to generate insight."
      );
    } finally {
      setGeneratingInsight(false);
    }
  };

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
      if (response.status === 401) {
        onUnauthorized?.();
        return;
      }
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
    if (response.status === 401) {
      onUnauthorized?.();
      return;
    }
    if (response.ok) {
      onCueDeleted(cueId);
    }
  };

  const cuesRemainingForInsight = Math.max(0, 3 - cues.length);

  return (
    <div className="py-4 space-y-4">
      {/* 1. Pattern Overview Card (Zero AI Calls) */}
      <section className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Pattern Overview · {nickname}
            </p>
            <h2 className="text-sm font-semibold text-stone-900">
              {stats.total === 0
                ? "No signals recorded yet"
                : `${stats.total} behavioral ${stats.total === 1 ? "cue" : "cues"} tracked`}
            </h2>
          </div>

          <span
            className={`inline-flex items-center rounded-xl border px-2.5 py-1 text-[11px] font-medium ${stats.statusPill.style}`}
          >
            {stats.statusPill.label}
          </span>
        </div>

        {/* Proportional Signal Bar */}
        <div className="space-y-2">
          <div
            aria-label="Signal distribution bar"
            className="flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100"
          >
            {stats.total > 0 && (
              <>
                {stats.counts.GREEN > 0 && (
                  <div
                    style={{ width: `${(stats.counts.GREEN / stats.total) * 100}%` }}
                    className="bg-emerald-500 transition-all duration-300"
                    title={`Green Flags: ${stats.counts.GREEN}`}
                  />
                )}
                {stats.counts.YELLOW > 0 && (
                  <div
                    style={{ width: `${(stats.counts.YELLOW / stats.total) * 100}%` }}
                    className="bg-amber-400 transition-all duration-300"
                    title={`Yellow Flags: ${stats.counts.YELLOW}`}
                  />
                )}
                {stats.counts.RED > 0 && (
                  <div
                    style={{ width: `${(stats.counts.RED / stats.total) * 100}%` }}
                    className="bg-red-500 transition-all duration-300"
                    title={`Red Flags: ${stats.counts.RED}`}
                  />
                )}
              </>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-emerald-800">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" />
              <span className="truncate font-medium">
                Green {stats.counts.GREEN} ({stats.pct.GREEN}%)
              </span>
            </div>
            <div className="flex items-center justify-center gap-1.5 text-amber-800">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" />
              <span className="truncate font-medium">
                Yellow {stats.counts.YELLOW} ({stats.pct.YELLOW}%)
              </span>
            </div>
            <div className="flex items-center justify-end gap-1.5 text-red-700">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-500" />
              <span className="truncate font-medium">
                Red {stats.counts.RED} ({stats.pct.RED}%)
              </span>
            </div>
          </div>
        </div>

        {/* Top Recurring Themes */}
        {stats.topCategories.length > 0 && (
          <div className="border-t border-stone-100 pt-3 space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Top Recurring Themes
            </p>
            <div className="flex flex-wrap gap-1.5">
              {stats.topCategories.map((theme) => (
                <span
                  key={theme.name}
                  className="rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700"
                >
                  {theme.name} · {theme.count}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 2. AI Pattern & "Mirror Mode" Self-Insight Card */}
      <section className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 shadow-2xs space-y-3.5">
        {cues.length < 3 ? (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-stone-900">
                <Sparkles className="h-4 w-4 text-rose-700" />
                <span>Pattern &amp; Mirror Mode</span>
              </div>
              <span className="text-[11px] font-medium text-stone-500">
                {cues.length} / 3 cues
              </span>
            </div>
            <p className="text-xs leading-relaxed text-stone-600">
              Log{" "}
              <span className="font-semibold text-stone-900">
                {cuesRemainingForInsight}{" "}
                {cuesRemainingForInsight === 1 ? "more moment" : "more moments"}
              </span>{" "}
              with {nickname} to unlock Pattern &amp; Mirror Insights.
            </p>
            <div className="h-2 w-full overflow-hidden rounded-full bg-stone-100">
              <div
                style={{ width: `${Math.min(100, (cues.length / 3) * 100)}%` }}
                className="h-full rounded-full bg-rose-700 transition-all duration-300"
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-stone-100 text-rose-700">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-stone-900">
                    Pattern &amp; Mirror Mode
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    {cachedInsightState.isStale
                      ? "New cues logged since your last insight"
                      : "Grounded synthesis across your timeline"}
                  </p>
                </div>
              </div>

              {cachedInsightState.insight ? (
                <button
                  type="button"
                  onClick={handleGenerateInsight}
                  disabled={generatingInsight}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-50 ${
                    cachedInsightState.isStale
                      ? "border-rose-700 bg-rose-50 text-rose-800 hover:bg-rose-100"
                      : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  {generatingInsight ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {generatingInsight ? "Refreshing..." : "Refresh insight"}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleGenerateInsight}
                  disabled={generatingInsight}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50 transition-colors"
                >
                  {generatingInsight ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {generatingInsight
                      ? "Generating insight..."
                      : "Generate Pattern & Mirror Insight"}
                  </span>
                </button>
              )}
            </div>

            {insightError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>{insightError}</span>
              </div>
            )}

            {cachedInsightState.insight && (
              <div className="grid grid-cols-1 gap-3">
                {/* Part 1: Relationship Pattern Over Time */}
                <div className="rounded-xl border border-stone-200 bg-[#FAF9F7] p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-600">
                    <TrendingUp className="h-3.5 w-3.5 text-rose-700" />
                    <span>Relationship Pattern Over Time</span>
                  </div>
                  <p className="text-xs sm:text-[13px] leading-relaxed text-stone-800">
                    {cachedInsightState.insight.patternSummary}
                  </p>
                </div>

                {/* Part 2: Mirror Mode: Your Pattern + Weekly Focus */}
                <div className="rounded-xl border border-stone-200 bg-white p-3.5 space-y-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-rose-700">
                      <Sparkles className="h-3.5 w-3.5 text-rose-700" />
                      <span>Mirror Mode: Your Pattern</span>
                    </div>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-stone-800">
                      {cachedInsightState.insight.mirrorInsight}
                    </p>
                  </div>

                  <div className="flex items-start gap-2 rounded-xl border border-stone-200 bg-[#FAF9F7] px-3 py-2">
                    <Target className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-700" />
                    <p className="text-xs leading-relaxed text-stone-800">
                      <span className="font-semibold">This week&apos;s focus: </span>
                      {cachedInsightState.insight.weeklyFocus}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Controls: Filter + Manual Log */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(["ALL", ...FLAG_TYPES] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`h-8 rounded-xl px-3 text-xs font-medium transition-colors ${
                filter === item
                  ? "border border-rose-700 bg-rose-50 text-rose-800"
                  : "border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
              }`}
            >
              {item === "ALL" ? `All (${cues.length})` : FLAG_META[item].label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-xs font-medium text-stone-800 hover:bg-stone-50 transition-colors"
        >
          <Plus className="h-3.5 w-3.5 text-rose-700" />
          Log Cue
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAddCue}
          className="rounded-2xl border border-stone-200 bg-white p-4 shadow-2xs space-y-3"
        >
          <p className="text-xs font-semibold text-stone-900">
            Log an objective behavioral cue
          </p>
          <textarea
            rows={2}
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="e.g., Followed through on Sunday plans and checked in before arriving."
            className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:border-stone-400 focus:outline-none"
          />
          <div className="grid grid-cols-2 gap-2.5">
            <select
              value={flagType}
              onChange={(e) => setFlagType(e.target.value as FlagTypeValue)}
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 focus:border-stone-400 focus:outline-none"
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
              className="rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 focus:border-stone-400 focus:outline-none"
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
              className="rounded-xl border border-stone-200 px-3 py-1.5 text-xs text-stone-600 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Cue"}
            </button>
          </div>
        </form>
      )}

      {/* Chronological Cue List */}
      {filteredCues.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center space-y-2">
          <CalendarClock className="mx-auto h-7 w-7 text-stone-400" />
          <p className="text-sm font-medium text-stone-900">
            No behavioral cues logged yet
          </p>
          <p className="text-xs text-stone-500">
            Cues are extracted automatically when you chat with Dilwise, or you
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
                className={`rounded-2xl border border-stone-200 border-l-4 ${meta.border} bg-white p-3.5 shadow-2xs`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium ${meta.badge}`}
                      >
                        <Icon className="h-3 w-3" />
                        {meta.label}
                      </span>
                      <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                        {cue.category}
                      </span>
                      <span className="text-[11px] text-stone-500">
                        {dateStr}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-stone-900">
                      {cue.summary}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDelete(cue.id)}
                    aria-label="Delete cue"
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 transition-colors"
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
