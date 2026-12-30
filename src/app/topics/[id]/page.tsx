import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OverallProgress, TopicExercises } from "@/components/home/TopicExercises";
import { getExerciseSummaries, topics } from "@/exercises";
import { getTopic } from "@/exercises/topics";

export function generateStaticParams() {
  return topics.map((topic) => ({ id: topic.id }));
}

export async function generateMetadata({ params }: PageProps<"/topics/[id]">): Promise<Metadata> {
  const { id } = await params;
  const topic = getTopic(id);
  if (!topic) return { title: "Topic not found" };
  return {
    title: `${topic.title} exercises`,
    description: `${topic.blurb} Practice every ${topic.title} React interview exercise in the browser.`,
    alternates: { canonical: `/topics/${topic.id}` },
  };
}

function TopicFallback() {
  return <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6" aria-hidden />;
}

async function Topic({ params }: { params: PageProps<"/topics/[id]">["params"] }) {
  const { id } = await params;
  const topic = getTopic(id);
  if (!topic) notFound();

  const exercises = getExerciseSummaries().filter((exercise) => exercise.topic === topic.id);
  const index = topics.findIndex((item) => item.id === topic.id);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
      <p className="text-sm text-muted">
        <Link href="/" className="hover:text-fg">
          All topics
        </Link>
        <span aria-hidden> / </span>
        <span>{topic.title}</span>
      </p>
      <header className="mt-4 flex flex-col gap-6 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-3">
          <p className="font-mono text-[11px] text-muted">{String(index + 1).padStart(2, "0")}</p>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{topic.title}</h1>
          <p className="text-muted">{topic.blurb}</p>
        </div>
        <OverallProgress ids={exercises.map((exercise) => exercise.id)} />
      </header>
      <section aria-labelledby="topic-exercises" className="mt-8 overflow-hidden rounded-lg border border-border bg-surface">
        <h2 id="topic-exercises" className="sr-only">
          {topic.title} exercises
        </h2>
        <TopicExercises topicTitle={topic.title} exercises={exercises} />
      </section>
    </main>
  );
}

export default function TopicPage({ params }: PageProps<"/topics/[id]">) {
  return (
    <Suspense fallback={<TopicFallback />}>
      <Topic params={params} />
    </Suspense>
  );
}
