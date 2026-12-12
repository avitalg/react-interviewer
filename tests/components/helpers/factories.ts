import type { FollowingExercise } from "@/exercises/types";
import type { RequirementResult } from "@/lib/checks/verdict";
import type { ReviewReport } from "@/lib/review/types";

export function makeReport(overrides: Partial<ReviewReport> = {}): ReviewReport {
  const requirements: RequirementResult[] = [{ id: "r1", text: "Shows the `count`", status: "pass", failures: [] }];
  return {
    submittedCode: "const a = 1;",
    verdict: "pass",
    requirements,
    checks: [{ id: "c1", requirementId: "r1", label: "Shows count", kind: "runtime", passed: true }],
    good: [],
    issues: [],
    notes: [],
    aiNotes: [],
    ai: { status: "off" },
    ...overrides,
  };
}

export function makeFollowing(id: string, overrides: Partial<FollowingExercise> = {}): FollowingExercise {
  return { id, topic: "state", topicTitle: "State", title: `Title ${id}`, difficulty: "Easy", ...overrides };
}

import type { ClientExercise } from "@/exercises/types";
import type { Evaluation } from "@/lib/review/evaluate";

export function makeExercise(overrides: Partial<ClientExercise> = {}): ClientExercise {
  return {
    id: "ex",
    topic: "state",
    topicTitle: "State (useState)",
    title: "Counter",
    difficulty: "Easy",
    description: "Build a counter.",
    requirements: [{ id: "r1", text: "Shows the count" }],
    starterCode: "// starter\n",
    checks: [{ id: "c1", requirementId: "r1", label: "Shows count", kind: "runtime", source: "() => {}" }],
    ...overrides,
  };
}

export function makeEvaluation(verdict: Evaluation["verdict"] = "pass"): Evaluation {
  const passed = verdict === "pass";
  const check = { id: "c1", requirementId: "r1", label: "Shows count", kind: "runtime" as const, passed, message: passed ? undefined : "Nope" };
  return {
    verdict,
    checks: [check],
    requirements: [{ id: "r1", text: "Shows the count", status: passed ? "pass" : "fail", failures: passed ? [] : [check] }],
  };
}
