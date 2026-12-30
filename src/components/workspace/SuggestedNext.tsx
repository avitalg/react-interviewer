"use client";

import Link from "next/link";
import { useState } from "react";
import type { FollowingExercise, TopicId } from "@/exercises/types";
import { trackEvent } from "@/lib/analytics";
import type { ExerciseStatus } from "@/lib/progress";
import { AccountMark } from "@/components/exercise/AccountMark";
import { DifficultyBadge, StatusPill, cx } from "@/components/ui";
import { requiresAccount } from "@/lib/access";

const MINIMIZED_KEY = "rip:try-next-minimized";

function readMinimized() {
  try {
    return localStorage.getItem(MINIMIZED_KEY) === "1";
  } catch {
    return false;
  }
}

function writeMinimized(minimized: boolean) {
  try {
    localStorage.setItem(MINIMIZED_KEY, minimized ? "1" : "0");
  } catch {
    // Preference just won't persist.
  }
}

export function SuggestedNext({
  suggestions,
  statuses,
  currentTopic,
  fromExerciseId,
  variant = "panel",
  compact = false,
}: {
  suggestions: FollowingExercise[];
  statuses: Record<string, ExerciseStatus | undefined>;
  currentTopic: TopicId;
  fromExerciseId: string;
  variant?: "panel" | "inline";
  compact?: boolean;
}) {
  const collapsible = variant === "panel";
  const [minimized, setMinimized] = useState(() => collapsible && readMinimized());
  if (suggestions.length === 0) return null;

  const collapsed = collapsible && minimized;
  const padX = compact ? "px-4" : "px-6";
  const list = (
    <ul
      id={collapsible ? "suggested-next-list" : undefined}
      hidden={collapsed}
      className={collapsible ? `${padX} pb-3` : undefined}
    >
      {suggestions.map((suggestion) => {
        const differentTopic = suggestion.topic !== currentTopic;
        return (
          <li key={suggestion.id}>
            <Link
              href={`/exercise/${suggestion.id}`}
              // The compact column is too narrow for one line, so the title gets its own.
              className={cx(
                "group -mx-2 flex items-center gap-x-2 gap-y-0.5 rounded-md px-2 py-1.5 transition hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none",
                compact && "flex-wrap",
              )}
              onClick={() =>
                trackEvent("exercise_select", {
                  exercise_id: suggestion.id,
                  topic: suggestion.topic,
                  difficulty: suggestion.difficulty,
                  from_exercise_id: fromExerciseId,
                })
              }
            >
              <span className={cx("min-w-0 truncate text-sm text-fg group-hover:text-accent", compact ? "w-full" : "flex-1")}>
                {suggestion.title}
              </span>
              {requiresAccount(suggestion) ? <AccountMark /> : null}
              {differentTopic && !compact ? (
                <span className="hidden max-w-28 shrink-0 truncate text-xs text-muted lg:inline">{suggestion.topicTitle}</span>
              ) : null}
              <DifficultyBadge difficulty={suggestion.difficulty} />
              <span className={compact ? "shrink-0" : "w-[5.5rem] shrink-0 text-right"}>
                <StatusPill status={statuses[suggestion.id] ?? "not-started"} />
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <section
      aria-label="Suggested next exercises"
      // In the compact column the task comes first: cap this list and let it scroll on short screens.
      className={cx(
        collapsible ? "border-b border-border bg-surface" : "mt-4",
        compact && "max-h-[42%] shrink-0 overflow-y-auto",
      )}
    >
      {collapsible ? (
        <h2 className="text-xs font-semibold tracking-wide text-muted uppercase">
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-controls="suggested-next-list"
            title={collapsed ? "Show suggested exercises" : "Minimize"}
            onClick={() => {
              setMinimized((current) => {
                const next = !current;
                writeMinimized(next);
                return next;
              });
            }}
            className={cx(
              "flex w-full cursor-pointer items-center justify-between gap-2 py-3 text-left select-none hover:text-fg",
              padX,
            )}
          >
            <span>Try next</span>
            <span className="flex items-center gap-2">
              {collapsed ? (
                <span aria-hidden className="font-mono text-[10px] font-medium tracking-normal normal-case">
                  {suggestions.length}
                </span>
              ) : null}
              <svg
                className={cx("shrink-0 transition", !collapsed && "rotate-180")}
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </button>
        </h2>
      ) : (
        <h2 className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Try next</h2>
      )}
      {list}
    </section>
  );
}
