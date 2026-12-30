import { describe, expect, it } from "vitest";
import {
  authEventProperties,
  authKindFromPath,
  exerciseIdFromRedirect,
  isRecent,
  NEW_ACCOUNT_MS,
} from "@/lib/auth-events";

describe("exerciseIdFromRedirect", () => {
  it("reads the exercise id from a path or absolute URL", () => {
    expect(exerciseIdFromRedirect("/exercise/cond-modal")).toBe("cond-modal");
    expect(exerciseIdFromRedirect("/exercise/cond-modal?foo=1")).toBe("cond-modal");
    expect(exerciseIdFromRedirect("https://www.reactinterviewer.com/exercise/hooks-debounce")).toBe("hooks-debounce");
  });

  it("ignores missing or unrelated redirects", () => {
    expect(exerciseIdFromRedirect(null)).toBeUndefined();
    expect(exerciseIdFromRedirect("/")).toBeUndefined();
    expect(exerciseIdFromRedirect("/topics/hooks")).toBeUndefined();
    expect(exerciseIdFromRedirect("not a url")).toBeUndefined();
  });
});

describe("authKindFromPath", () => {
  it("recognizes Clerk sign-in and sign-up routes, including nested steps", () => {
    expect(authKindFromPath("/sign-in")).toBe("sign_in");
    expect(authKindFromPath("/sign-in/factor-one")).toBe("sign_in");
    expect(authKindFromPath("/sign-up")).toBe("sign_up");
    expect(authKindFromPath("/sign-up/verify-email-address")).toBe("sign_up");
  });

  it("ignores other pages", () => {
    expect(authKindFromPath("/")).toBeNull();
    expect(authKindFromPath("/exercise/cond-modal")).toBeNull();
  });
});

describe("isRecent", () => {
  const now = Date.parse("2026-12-30T12:00:00Z");

  it("is true for a timestamp inside the window", () => {
    expect(isRecent(new Date(now - 30_000), now, NEW_ACCOUNT_MS)).toBe(true);
  });

  it("is false for a missing or old timestamp", () => {
    expect(isRecent(null, now, NEW_ACCOUNT_MS)).toBe(false);
    expect(isRecent(new Date(now - NEW_ACCOUNT_MS), now, NEW_ACCOUNT_MS)).toBe(false);
  });
});

describe("authEventProperties", () => {
  it("defaults to a direct page visit", () => {
    expect(authEventProperties(null)).toEqual({ source: "page" });
  });

  it("keeps the Hard-exercise source and id", () => {
    expect(
      authEventProperties({ kind: "sign_up", source: "hard_exercise_gate", exerciseId: "cond-modal" }),
    ).toEqual({ source: "hard_exercise_gate", exercise_id: "cond-modal" });
  });

  it("keeps the submit-prompt source and id", () => {
    expect(
      authEventProperties({ kind: "sign_in", source: "submit_prompt", exerciseId: "cond-login" }),
    ).toEqual({ source: "submit_prompt", exercise_id: "cond-login" });
  });
});
