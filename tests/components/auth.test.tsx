import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthEvents } from "@/components/auth/AuthEvents";
import { HeaderAuth } from "@/components/auth/HeaderAuth";
import { ExerciseGate } from "@/components/exercise/ExerciseGate";
import { trackEvent } from "@/lib/analytics";
import { AUTH_COMPLETE_KEY, AUTH_INTENT_KEY, rememberAuthIntent } from "@/lib/auth-events";

const tracked = vi.mocked(trackEvent);

const clerk = vi.hoisted(() => ({
  auth: { isLoaded: true, userId: null as string | null },
  user: {
    isLoaded: true,
    isSignedIn: false,
    user: null as { createdAt: Date | null } | null,
  },
  session: {
    isLoaded: true,
    isSignedIn: false,
    session: null as { id: string; createdAt: Date } | null,
  },
}));

const nav = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("@clerk/nextjs", () => ({
  useAuth: () => clerk.auth,
  useUser: () => clerk.user,
  useSession: () => clerk.session,
  UserButton: () => <div>Account</div>,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
}));

beforeEach(() => {
  tracked.mockClear();
  sessionStorage.clear();
  localStorage.removeItem(AUTH_COMPLETE_KEY);
  clerk.auth = { isLoaded: true, userId: null };
  clerk.user = { isLoaded: true, isSignedIn: false, user: null };
  clerk.session = { isLoaded: true, isSignedIn: false, session: null };
  nav.pathname = "/";
  window.history.replaceState({}, "", "/");
});

describe("ExerciseGate", () => {
  it("reports Hard-exercise interest and remembers the sign-up source", async () => {
    render(<ExerciseGate exerciseId="cond-modal" title="Accessible modal" topic="conditional" />);
    expect(tracked).toHaveBeenCalledWith("hard_exercise_gate", { exercise_id: "cond-modal", topic: "conditional" });

    await userEvent.click(screen.getByRole("link", { name: "Create an account" }));
    expect(JSON.parse(sessionStorage.getItem(AUTH_INTENT_KEY)!)).toEqual({
      kind: "sign_up",
      source: "hard_exercise_gate",
      exerciseId: "cond-modal",
    });
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/sign-up?redirect_url=%2Fexercise%2Fcond-modal",
    );
  });

  it("remembers a sign-in started from the Hard-exercise gate", async () => {
    render(<ExerciseGate exerciseId="cond-modal" title="Accessible modal" topic="conditional" />);
    await userEvent.click(screen.getByRole("link", { name: "Sign in" }));
    expect(JSON.parse(sessionStorage.getItem(AUTH_INTENT_KEY)!)).toEqual({
      kind: "sign_in",
      source: "hard_exercise_gate",
      exerciseId: "cond-modal",
    });
  });
});

describe("HeaderAuth", () => {
  it("remembers that sign-in started from the header", async () => {
    render(<HeaderAuth />);
    await userEvent.click(screen.getByRole("link", { name: "Sign in" }));
    expect(JSON.parse(sessionStorage.getItem(AUTH_INTENT_KEY)!)).toEqual({ kind: "sign_in", source: "header" });
  });
});

describe("AuthEvents", () => {
  it("reports sign-in start from the header", () => {
    rememberAuthIntent({ kind: "sign_in", source: "header" });
    nav.pathname = "/sign-in";
    render(<AuthEvents />);
    expect(tracked).toHaveBeenCalledWith("sign_in_start", { source: "header" });
  });

  it("reports sign-up start with the Hard exercise that sent the visitor", () => {
    rememberAuthIntent({ kind: "sign_up", source: "hard_exercise_gate", exerciseId: "cond-modal" });
    nav.pathname = "/sign-up";
    window.history.replaceState({}, "", "/sign-up?redirect_url=%2Fexercise%2Fcond-modal");
    render(<AuthEvents />);
    expect(tracked).toHaveBeenCalledWith("sign_up_start", {
      source: "hard_exercise_gate",
      exercise_id: "cond-modal",
    });
  });

  it("reports a completed registration once for a new session", () => {
    rememberAuthIntent({ kind: "sign_up", source: "hard_exercise_gate", exerciseId: "cond-modal" });
    clerk.session = {
      isLoaded: true,
      isSignedIn: true,
      session: { id: "sess_1", createdAt: new Date() },
    };
    clerk.user = {
      isLoaded: true,
      isSignedIn: true,
      user: { createdAt: new Date() },
    };
    const { rerender } = render(<AuthEvents />);
    expect(tracked).toHaveBeenCalledWith("sign_up", {
      source: "hard_exercise_gate",
      exercise_id: "cond-modal",
    });
    tracked.mockClear();
    rerender(<AuthEvents />);
    expect(tracked).not.toHaveBeenCalled();
  });

  it("reports a completed sign-in for an existing account", () => {
    rememberAuthIntent({ kind: "sign_in", source: "header" });
    clerk.session = {
      isLoaded: true,
      isSignedIn: true,
      session: { id: "sess_2", createdAt: new Date() },
    };
    clerk.user = {
      isLoaded: true,
      isSignedIn: true,
      user: { createdAt: new Date(Date.now() - 7 * 24 * 60 * 60_000) },
    };
    render(<AuthEvents />);
    expect(tracked).toHaveBeenCalledWith("sign_in", { source: "header" });
  });

  it("does not report a returning session as a new sign-in", () => {
    clerk.session = {
      isLoaded: true,
      isSignedIn: true,
      session: { id: "sess_old", createdAt: new Date(Date.now() - 2 * 24 * 60 * 60_000) },
    };
    clerk.user = {
      isLoaded: true,
      isSignedIn: true,
      user: { createdAt: new Date(Date.now() - 30 * 24 * 60 * 60_000) },
    };
    render(<AuthEvents />);
    expect(tracked).not.toHaveBeenCalled();
  });
});
