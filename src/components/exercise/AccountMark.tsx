"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useAuth } from "@clerk/nextjs";

const explanation = "Sign in for free to open this Hard exercise.";

/** Lock shown on Hard exercises to visitors who aren't signed in. */
export function AccountMark() {
  const { userId } = useAuth();
  const [tip, setTip] = useState<{ top: number; left: number } | null>(null);

  if (userId) return null;

  return (
    <span
      className="relative inline-flex shrink-0 text-muted"
      onMouseEnter={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        setTip({ top: rect.top, left: rect.left + rect.width / 2 });
      }}
      onMouseLeave={() => setTip(null)}
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
      <span className="sr-only">{explanation}</span>
      {tip
        ? createPortal(
            <span
              role="tooltip"
              className="pointer-events-none fixed z-50 w-max -translate-x-1/2 -translate-y-[calc(100%+6px)] whitespace-nowrap rounded-md border border-border bg-surface px-2 py-1 text-xs text-fg shadow-sm"
              style={{ top: tip.top, left: tip.left }}
            >
              {explanation}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
