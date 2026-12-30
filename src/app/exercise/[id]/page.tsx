import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getExercise, getExercises, getFollowingExercises, toClientExercise } from "@/exercises";
import { ExerciseGate } from "@/components/exercise/ExerciseGate";
import { ExerciseLoader } from "@/components/workspace/ExerciseLoader";
import { ExerciseAbout } from "@/components/exercise/ExerciseAbout";
import { WorkspaceSkeleton } from "@/components/workspace/WorkspaceSkeleton";
import { requiresAccount } from "@/lib/access";

export function generateStaticParams() {
  return getExercises().map((exercise) => ({ id: exercise.id }));
}

export async function generateMetadata({ params }: PageProps<"/exercise/[id]">): Promise<Metadata> {
  const { id } = await params;
  const exercise = getExercise(id);
  if (!exercise) return { title: "Exercise not found" };
  const description = exercise.description.trim().split(/\n\s*\n/)[0]?.replace(/[`*]/g, "") ?? exercise.title;
  const cta = " Practice it in your browser with instant feedback.";
  return {
    title: `${exercise.title}: React interview exercise`,
    description: description.length + cta.length <= 175 ? description + cta : description,
    alternates: { canonical: `/exercise/${exercise.id}` },
  };
}

async function Exercise({ params }: { params: PageProps<"/exercise/[id]">["params"] }) {
  const { id } = await params;
  const exercise = getExercise(id);
  if (!exercise) notFound();
  const locked = requiresAccount(exercise) && !(await auth()).userId;
  return (
    <>
      {/* Gives the workspace the full height under the 3rem header; the text below it sits under the fold. */}
      <div className="flex min-h-[calc(100dvh-3rem)] flex-col">
        {locked ? (
          <ExerciseGate exerciseId={exercise.id} title={exercise.title} topic={exercise.topic} />
        ) : (
          <ExerciseLoader exercise={toClientExercise(exercise)} followingExercises={getFollowingExercises(id)} />
        )}
      </div>
      <ExerciseAbout exercise={exercise} locked={locked} />
    </>
  );
}

export default function ExercisePage({ params }: PageProps<"/exercise/[id]">) {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <Exercise params={params} />
    </Suspense>
  );
}
