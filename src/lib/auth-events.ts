export type AuthKind = "sign_in" | "sign_up";
export type AuthSource = "header" | "hard_exercise_gate" | "submit_prompt" | "page";

const AUTH_SOURCES = new Set<AuthSource>(["header", "hard_exercise_gate", "submit_prompt", "page"]);

export interface AuthIntent {
  kind: AuthKind;
  source: AuthSource;
  exerciseId?: string;
}

export const AUTH_INTENT_KEY = "rip:auth-intent";
export const AUTH_COMPLETE_KEY = "rip:auth-complete";
export const NEW_ACCOUNT_MS = 5 * 60_000;
export const NEW_SESSION_MS = 10 * 60_000;

const trackedSessions = new Set<string>();

function readStore(store: "sessionStorage" | "localStorage"): Storage | null {
  try {
    return typeof window === "undefined" ? null : window[store];
  } catch {
    return null;
  }
}

/** `/exercise/:id` from a Clerk `redirect_url`, which may be a path or an absolute URL. */
export function exerciseIdFromRedirect(redirectUrl: string | null | undefined): string | undefined {
  if (!redirectUrl) return undefined;
  try {
    const path = redirectUrl.startsWith("http://") || redirectUrl.startsWith("https://")
      ? new URL(redirectUrl).pathname
      : redirectUrl;
    return path.match(/^\/exercise\/([^/?#]+)/)?.[1];
  } catch {
    return undefined;
  }
}

export function authKindFromPath(pathname: string): AuthKind | null {
  if (pathname === "/sign-up" || pathname.startsWith("/sign-up/")) return "sign_up";
  if (pathname === "/sign-in" || pathname.startsWith("/sign-in/")) return "sign_in";
  return null;
}

/** True when `date` is within `windowMs` of `now`, allowing a minute of clock skew. */
export function isRecent(date: Date | null | undefined, now: number, windowMs: number): boolean {
  if (!date) return false;
  const age = now - date.getTime();
  return age > -60_000 && age < windowMs;
}

export function rememberAuthIntent(intent: AuthIntent) {
  try {
    readStore("sessionStorage")?.setItem(AUTH_INTENT_KEY, JSON.stringify(intent));
  } catch {
    // Intent just won't survive the next page.
  }
}

export function readAuthIntent(): AuthIntent | null {
  try {
    const raw = readStore("sessionStorage")?.getItem(AUTH_INTENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthIntent>;
    if (parsed.kind !== "sign_in" && parsed.kind !== "sign_up") return null;
    if (!parsed.source || !AUTH_SOURCES.has(parsed.source)) return null;
    return {
      kind: parsed.kind,
      source: parsed.source,
      exerciseId: typeof parsed.exerciseId === "string" ? parsed.exerciseId : undefined,
    };
  } catch {
    return null;
  }
}

export function clearAuthIntent() {
  try {
    readStore("sessionStorage")?.removeItem(AUTH_INTENT_KEY);
  } catch {
    // Nothing to clear.
  }
}

export function authEventProperties(
  intent: AuthIntent | null,
  exerciseId?: string,
): Record<string, string> {
  const source = intent?.source ?? "page";
  const id = intent?.exerciseId ?? exerciseId;
  return id ? { source, exercise_id: id } : { source };
}

export function hasTrackedAuthSession(sessionId: string): boolean {
  if (trackedSessions.has(sessionId)) return true;
  try {
    return readStore("localStorage")?.getItem(AUTH_COMPLETE_KEY) === sessionId;
  } catch {
    return false;
  }
}

export function markAuthSessionTracked(sessionId: string) {
  trackedSessions.add(sessionId);
  try {
    readStore("localStorage")?.setItem(AUTH_COMPLETE_KEY, sessionId);
  } catch {
    // In-memory tracking still prevents duplicates in this tab.
  }
}
