"use client";

import dynamic from "next/dynamic";
import type { ClientExercise, FollowingExercise } from "@/exercises/types";
import { useAccountOwner } from "@/lib/progress";
import { WorkspaceSkeleton } from "./WorkspaceSkeleton";

// The workspace reads saved code from localStorage on its first render, so it only renders in the browser.
const Workspace = dynamic(() => import("./Workspace").then((mod) => mod.Workspace), {
  ssr: false,
  loading: WorkspaceSkeleton,
});

export function ExerciseLoader({
  exercise,
  followingExercises,
}: {
  exercise: ClientExercise;
  followingExercises: FollowingExercise[];
}) {
  // A new key on sign-in or sign-out drops the previous person's code, undo history and feedback.
  const owner = useAccountOwner();
  return <Workspace key={`${exercise.id}:${owner}`} exercise={exercise} followingExercises={followingExercises} />;
}
