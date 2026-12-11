import type { ExerciseStatus } from "@/lib/progress";

export const SUGGESTION_COUNT = 3;

/**
 * Picks the next exercises to offer. Unsolved ones stay in curriculum order and come first.
 * Solved ones fill the list only when fewer than `limit` unsolved exercises remain.
 */
export function pickSuggestions<T extends { id: string }>(
  following: readonly T[],
  statuses: Record<string, ExerciseStatus | undefined>,
  limit = SUGGESTION_COUNT,
): T[] {
  if (limit <= 0) return [];
  const unsolved: T[] = [];
  const solved: T[] = [];
  for (const exercise of following) {
    if (statuses[exercise.id] === "solved") solved.push(exercise);
    else unsolved.push(exercise);
  }
  const picked: T[] = [];
  for (const exercise of unsolved) {
    if (picked.length === limit) return picked;
    picked.push(exercise);
  }
  for (const exercise of solved) {
    if (picked.length === limit) return picked;
    picked.push(exercise);
  }
  return picked;
}
