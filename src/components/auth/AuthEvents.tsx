"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSession, useUser } from "@clerk/nextjs";
import { trackEvent } from "@/lib/analytics";
import {
  authEventProperties,
  authKindFromPath,
  clearAuthIntent,
  exerciseIdFromRedirect,
  hasTrackedAuthSession,
  isRecent,
  markAuthSessionTracked,
  NEW_ACCOUNT_MS,
  NEW_SESSION_MS,
  readAuthIntent,
  rememberAuthIntent,
} from "@/lib/auth-events";

/**
 * Auth funnel events:
 *  - `sign_in_start` / `sign_up_start`: the Clerk sign-in or sign-up page is shown.
 *  - `sign_in` / `sign_up`: a new session was created (completed sign-in or registration).
 * `source` is `header`, `hard_exercise_gate`, `submit_prompt`, or `page`. Exercise-driven visits also send `exercise_id`.
 */
export function AuthEvents() {
  const pathname = usePathname();
  const { isLoaded: sessionLoaded, session } = useSession();
  const { isLoaded: userLoaded, user } = useUser();
  const startedKind = useRef<string | null>(null);

  useEffect(() => {
    const kind = authKindFromPath(pathname);
    if (!kind) {
      startedKind.current = null;
      return;
    }
    if (startedKind.current === kind) return;
    startedKind.current = kind;

    const stored = readAuthIntent();
    const exerciseId =
      stored?.exerciseId ?? exerciseIdFromRedirect(new URLSearchParams(window.location.search).get("redirect_url"));
    const intent = {
      kind,
      source: stored?.source ?? "page",
      exerciseId,
    } as const;
    rememberAuthIntent(intent);
    trackEvent(`${kind}_start`, authEventProperties(intent));
  }, [pathname]);

  useEffect(() => {
    if (!sessionLoaded || !userLoaded || !session || !user) return;
    if (!isRecent(session.createdAt, Date.now(), NEW_SESSION_MS)) return;
    if (hasTrackedAuthSession(session.id)) return;

    const intent = readAuthIntent();
    const kind = isRecent(user.createdAt, Date.now(), NEW_ACCOUNT_MS) ? "sign_up" : (intent?.kind ?? "sign_in");
    markAuthSessionTracked(session.id);
    trackEvent(kind, authEventProperties(intent));
    clearAuthIntent();
  }, [sessionLoaded, userLoaded, session, user]);

  return null;
}
