"use client";

import Link from "next/link";
import type { FollowingExercise, TopicId } from "@/exercises/types";
import { trackEvent } from "@/lib/analytics";
import type { ExerciseStatus } from "@/lib/progress";
import { DifficultyBadge, StatusPill } from "@/components/ui";

export function SuggestedNext({
  suggestions,
  statuses,
  currentTopic,
  fromExerciseId,
  variant = "panel",
}: {
  suggestions: FollowingExercise[];
  statuses: Record<string, ExerciseStatus | undefined>;
  currentTopic: TopicId;
  fromExerciseId: string;
  variant?: "panel" | "inline";
}) {
  if (suggestions.length === 0) return null;
  return (
    <section
      aria-label="Suggested next exercises"
      className={variant === "panel" ? "border-b border-border bg-surface px-6 py-3" : "mt-4"}
    >
      <h2 className="mb-1.5 text-xs font-semibold tracking-wide text-muted uppercase">Try next</h2>
      <ul>
        {suggestions.map((suggestion) => {
          const differentTopic = suggestion.topic !== currentTopic;
          return (
            <li key={suggestion.id}>
              <Link
                href={`/exercise/${suggestion.id}`}
                className="group -mx-2 flex items-center gap-2 rounded-md px-2 py-1.5 transition hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none"
                onClick={() =>
                  trackEvent("exercise_select", {
                    exercise_id: suggestion.id,
                    topic: suggestion.topic,
                    difficulty: suggestion.difficulty,
                    from_exercise_id: fromExerciseId,
                  })
                }
              >
                <span className="min-w-0 flex-1 truncate text-sm text-fg group-hover:text-accent">{suggestion.title}</span>
                {differentTopic ? (
                  <span className="hidden max-w-28 shrink-0 truncate text-xs text-muted lg:inline">{suggestion.topicTitle}</span>
                ) : null}
                <DifficultyBadge difficulty={suggestion.difficulty} />
                <span className="w-[5.5rem] shrink-0 text-right">
                  <StatusPill status={statuses[suggestion.id] ?? "not-started"} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
