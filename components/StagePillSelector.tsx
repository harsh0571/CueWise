"use client";

import {
  GOAL_LABELS,
  RELATIONSHIP_STAGES,
  STAGE_LABELS,
  USER_GOALS,
  type RelationshipStageValue,
  type UserGoalValue,
} from "@/lib/schemas";

interface PillOption<T extends string> {
  value: T;
  label: string;
}

interface PillSelectorProps<T extends string> {
  label?: string;
  options: readonly PillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}

function PillSelector<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: PillSelectorProps<T>) {
  return (
    <div className="space-y-1.5">
      {label && (
        <span className="block text-xs font-medium text-stone-700">
          {label}
        </span>
      )}
      <div
        role="radiogroup"
        aria-label={label}
        className="flex flex-wrap gap-1.5"
      >
        {options.map((opt) => {
          const isActive = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={isActive}
              disabled={disabled}
              onClick={() => onChange(opt.value)}
              className={`inline-flex h-9 items-center justify-center rounded-xl border px-3 text-xs font-medium transition-colors disabled:opacity-50 ${
                isActive
                  ? "border-rose-700 bg-rose-50 text-rose-800"
                  : "border-stone-200 bg-white text-stone-600 hover:border-stone-300 hover:bg-stone-50 hover:text-stone-900"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const STAGE_OPTIONS: readonly PillOption<RelationshipStageValue>[] =
  RELATIONSHIP_STAGES.map((stage) => ({
    value: stage,
    label: STAGE_LABELS[stage],
  }));

const GOAL_OPTIONS: readonly PillOption<UserGoalValue>[] = USER_GOALS.map(
  (goal) => ({
    value: goal,
    label: GOAL_LABELS[goal],
  })
);

interface StagePillSelectorProps {
  value: RelationshipStageValue;
  onChange: (stage: RelationshipStageValue) => void;
  label?: string;
  disabled?: boolean;
}

export function StagePillSelector({
  value,
  onChange,
  label = "Stage",
  disabled,
}: StagePillSelectorProps) {
  return (
    <PillSelector
      label={label}
      options={STAGE_OPTIONS}
      value={value}
      onChange={onChange}
      disabled={disabled}
    />
  );
}

interface GoalPillSelectorProps {
  value: UserGoalValue;
  onChange: (goal: UserGoalValue) => void;
  label?: string;
  disabled?: boolean;
}

export function GoalPillSelector({
  value,
  onChange,
  label = "Goal",
  disabled,
}: GoalPillSelectorProps) {
  return (
    <PillSelector
      label={label}
      options={GOAL_OPTIONS}
      value={value}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
