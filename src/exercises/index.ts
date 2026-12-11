import "server-only";
import { allExercises } from "./all";
import { getTopic } from "./topics";
import type { Exercise, ExerciseSummary, FollowingExercise } from "./types";

export { topics } from "./topics";
export { toClientExercise } from "./serialize";

export function getExercises(): Exercise[] {
  return allExercises;
}

export function getExercise(id: string): Exercise | undefined {
  return allExercises.find((exercise) => exercise.id === id);
}

export function getExerciseSummaries(): ExerciseSummary[] {
  return allExercises.map(({ id, topic, title, difficulty }) => ({ id, topic, title, difficulty }));
}

/** Every other exercise, starting after `id` and wrapping to the start. The current exercise is excluded. */
export function getFollowingExercises(id: string): FollowingExercise[] {
  const index = allExercises.findIndex((exercise) => exercise.id === id);
  if (index < 0) return [];
  return [...allExercises.slice(index + 1), ...allExercises.slice(0, index)].map((exercise) => ({
    id: exercise.id,
    topic: exercise.topic,
    title: exercise.title,
    difficulty: exercise.difficulty,
    topicTitle: getTopic(exercise.topic)?.title ?? exercise.topic,
  }));
}
