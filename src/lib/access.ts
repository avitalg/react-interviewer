import type { Difficulty } from "@/exercises/types";

/**
 * Hard exercises need a signed-in account only while NEXT_PUBLIC_HARD_REQUIRES_ACCOUNT is "true".
 * Otherwise they are open like the rest and show no lock. Next.js inlines the value at build time.
 */
export function requiresAccount(exercise: { difficulty: Difficulty }): boolean {
  return process.env.NEXT_PUBLIC_HARD_REQUIRES_ACCOUNT === "true" && exercise.difficulty === "Hard";
}
