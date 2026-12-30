"use client";

import { useEffect, useRef, type RefObject } from "react";
import { rememberAuthIntent } from "@/lib/auth-events";
import { ButtonLink } from "@/components/ui";

export function SaveProgressPrompt({
  exerciseId,
  onClose,
  fallbackFocusRef,
}: {
  exerciseId: string;
  onClose: () => void;
  /** Focused on close when nothing was focused on open (a disabled Submit button drops focus). */
  fallbackFocusRef: RefObject<HTMLElement | null>;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const next = encodeURIComponent(`/exercise/${exerciseId}`);

  useEffect(() => {
    const active = document.activeElement as HTMLElement | null;
    const previous = active && active !== document.body ? active : fallbackFocusRef.current;
    panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previous?.focus?.();
    };
  }, [onClose, fallbackFocusRef]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={onClose}>
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-progress-title"
        tabIndex={-1}
        onMouseDown={(event) => event.stopPropagation()}
        className="relative w-full max-w-sm rounded-xl border border-accent/40 bg-surface-2 p-5 shadow-2xl outline-none"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 text-muted hover:text-fg"
          aria-label="Close"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
        <h2 id="save-progress-title" className="pr-6 text-base font-semibold tracking-tight">
          Save your progress
        </h2>
        <p className="mt-2 text-sm text-muted">Sign up to keep solved exercises on your account.</p>
        <ButtonLink
          href={`/sign-up?redirect_url=${next}`}
          variant="primary"
          data-autofocus
          className="mt-5 h-9 w-full"
          onClick={() => rememberAuthIntent({ kind: "sign_up", source: "submit_prompt", exerciseId })}
        >
          Sign up for free
        </ButtonLink>
      </div>
    </div>
  );
}
