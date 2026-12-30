import { describe, expect, it, vi } from "vitest";
import { requiresAccount } from "@/lib/access";
import { mergeProgress, mergeProgressLists } from "@/lib/progress-merge";
import { allExercises } from "@/exercises/all";
import { topics } from "@/exercises/topics";

describe("requiresAccount", () => {
  it("gates nothing while the flag is off", () => {
    vi.stubEnv("NEXT_PUBLIC_HARD_REQUIRES_ACCOUNT", "");
    expect(allExercises.filter((exercise) => requiresAccount(exercise))).toEqual([]);
    vi.unstubAllEnvs();
  });

  it("gates only Hard exercises", () => {
    expect(requiresAccount({ difficulty: "Easy" })).toBe(false);
    expect(requiresAccount({ difficulty: "Medium" })).toBe(false);
    expect(requiresAccount({ difficulty: "Hard" })).toBe(true);
    const hard = allExercises.filter((exercise) => requiresAccount(exercise));
    expect(hard.length).toBeGreaterThan(0);
    for (const topic of topics) {
      expect(hard.some((exercise) => exercise.topic === topic.id), topic.id).toBe(true);
    }
  });
});

describe("mergeProgress", () => {
  it("keeps a solved exercise solved and the higher submission count", () => {
    expect(
      mergeProgress(
        { solved: true, submissions: 2, lastVerdict: "pass" },
        { solved: false, submissions: 4, lastVerdict: "partial" },
      ),
    ).toEqual({ solved: true, submissions: 4, lastVerdict: "partial" });
  });

  it("unions exercises from the browser and the account", () => {
    const merged = mergeProgressLists(
      [{ exerciseId: "a", solved: true, submissions: 1, lastVerdict: "pass" }],
      [{ exerciseId: "b", solved: false, submissions: 2, lastVerdict: "not-yet" }],
    );
    expect(merged).toEqual(
      expect.arrayContaining([
        { exerciseId: "a", solved: true, submissions: 1, lastVerdict: "pass" },
        { exerciseId: "b", solved: false, submissions: 2, lastVerdict: "not-yet" },
      ]),
    );
  });
});
