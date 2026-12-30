import type { Difficulty } from "@/exercises/types";

/** Hard exercises need a signed-in account. Easy and Medium stay open. */
export function requiresAccount(exercise: { difficulty: Difficulty }): boolean {
  return exercise.difficulty === "Hard";
}
