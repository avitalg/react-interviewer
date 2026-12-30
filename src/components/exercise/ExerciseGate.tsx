"use client";

import { useEffect } from "react";
import Link from "next/link";
import type { TopicId } from "@/exercises/types";
import { trackEvent } from "@/lib/analytics";
import { rememberAuthIntent } from "@/lib/auth-events";
import { ButtonLink } from "@/components/ui";

export function ExerciseGate({
  exerciseId,
  title,
  topic,
}: {
  exerciseId: string;
  title: string;
  topic: TopicId;
}) {
  const next = encodeURIComponent(`/exercise/${exerciseId}`);

  useEffect(() => {
    trackEvent("hard_exercise_gate", { exercise_id: exerciseId, topic });
  }, [exerciseId, topic]);

  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-4 px-4 py-16">
      <p className="font-mono text-xs text-muted">Hard exercise</p>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted">
        Sign in to practice this exercise. Easy and Medium exercises stay open without an account. Your solved progress
        is saved to the account. The code you type stays in this browser.
      </p>
      <div className="flex flex-wrap gap-3">
        <ButtonLink
          href={`/sign-up?redirect_url=${next}`}
          variant="primary"
          onClick={() => rememberAuthIntent({ kind: "sign_up", source: "hard_exercise_gate", exerciseId })}
        >
          Create an account
        </ButtonLink>
        <ButtonLink
          href={`/sign-in?redirect_url=${next}`}
          onClick={() => rememberAuthIntent({ kind: "sign_in", source: "hard_exercise_gate", exerciseId })}
        >
          Sign in
        </ButtonLink>
      </div>
      <Link href="/" className="text-sm text-accent hover:underline">
        All exercises
      </Link>
    </section>
  );
}
