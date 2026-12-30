"use client";

import type { ClientExercise } from "@/exercises/types";
import type { RequirementStatus } from "@/lib/checks/verdict";
import { Inline, RichText, cx } from "@/components/ui";

function RequirementIcon({ status }: { status?: RequirementStatus }) {
  if (status === "pass") {
    return (
      <span className="mt-0.5 text-emerald-500" role="img" aria-label="Passed">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="M20 6 9 17l-5-5" />
        </svg>
      </span>
    );
  }
  if (status === "fail") {
    return (
      <span className="mt-0.5 text-rose-500" role="img" aria-label="Not met">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="M18 6 6 18M6 6l12 12" />
        </svg>
      </span>
    );
  }
  return (
    <span className="mt-0.5 text-muted" role="img" aria-label={status === "unverified" ? "Not checked automatically" : "Not checked yet"}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <circle cx="12" cy="12" r="8" />
      </svg>
    </span>
  );
}

export function TaskPanel({
  exercise,
  statuses,
  fill = false,
}: {
  exercise: ClientExercise;
  statuses?: Record<string, RequirementStatus>;
  fill?: boolean;
}) {
  return (
    <details
      open
      className={cx(
        "group border-b border-border bg-surface",
        // The browser wraps a <details> body in ::details-content, which must flex too or long tasks get clipped.
        fill &&
          "flex min-h-0 flex-1 flex-col overflow-hidden [&::details-content]:flex [&::details-content]:min-h-0 [&::details-content]:flex-1 [&::details-content]:flex-col [&::details-content]:overflow-hidden",
      )}
    >
      <summary
        className={cx(
          "flex cursor-pointer list-none items-center justify-between pt-4 pb-3 text-xs font-medium tracking-wide text-muted uppercase select-none hover:text-fg",
          fill ? "px-4" : "px-6",
        )}
      >
        Task
        <svg
          className="transition group-open:rotate-180"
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
      </summary>
      <div
        className={cx(
          "space-y-5 overflow-auto pb-5 text-sm leading-relaxed text-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent",
          fill ? "min-h-0 flex-1 px-4" : "max-h-[38vh] px-6",
        )}
        role="region"
        aria-label="Task details"
        tabIndex={0}
      >
        <RichText text={exercise.description} />
        <div>
          <h3 className="mb-3 text-xs font-semibold tracking-wide text-fg uppercase">Requirements</h3>
          <ol className="space-y-2.5">
            {exercise.requirements.map((requirement, index) => {
              const status = statuses?.[requirement.id];
              return (
                <li key={requirement.id} className="flex gap-3">
                  <RequirementIcon status={status} />
                  <span className={cx(status === "pass" && "text-fg")}>
                    <span className="mr-1.5 font-mono text-xs text-muted">{index + 1}.</span>
                    <Inline text={requirement.text} />
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </details>
  );
}
