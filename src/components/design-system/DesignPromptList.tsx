"use client";

import Link from "next/link";
import type { DesignStatus } from "@/design-system/types";
import { useDesignStatuses } from "@/lib/design-progress";
import { cx } from "@/components/ui";

const statusLabel: Record<DesignStatus, string> = {
  "not-started": "Not started",
  draft: "Draft",
  submitted: "Submitted",
  junior: "Junior",
  mid: "Mid",
  senior: "Senior",
};

export function DesignPromptList({
  prompts,
}: {
  prompts: { id: string; title: string; summary: string }[];
}) {
  const statuses = useDesignStatuses(prompts.map((prompt) => prompt.id));

  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
      {prompts.map((prompt) => {
        const status = statuses[prompt.id] ?? "not-started";
        return (
          <li key={prompt.id}>
            <Link
              href={`/design-system/${prompt.id}`}
              className="group flex items-center gap-3 px-4 py-3 transition hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-fg group-hover:text-accent">{prompt.title}</span>
                <span className="mt-0.5 block text-xs text-muted">{prompt.summary}</span>
              </span>
              <span className={cx("shrink-0 text-xs", status === "not-started" ? "text-muted" : "text-fg")}>
                {statusLabel[status]}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
