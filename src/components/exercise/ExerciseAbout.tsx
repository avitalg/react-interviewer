import Link from "next/link";
import { getArticles } from "@/blog";
import { Markdown } from "@/components/blog/Markdown";
import { DifficultyBadge } from "@/components/ui";
import type { Exercise } from "@/exercises/types";
import { getTopic } from "@/exercises/topics";

/**
 * Plain, server-rendered text about an exercise, shown below the workspace.
 * The workspace itself only renders in the browser, so without this the page's HTML has no text for search engines.
 * Only public fields are used here: never the reference solution.
 */
export function ExerciseAbout({ exercise, locked = false }: { exercise: Exercise; locked?: boolean }) {
  const topic = getTopic(exercise.topic);
  const guides = getArticles().filter((article) => article.relatedExercises.includes(exercise.id));
  const requirements = exercise.requirements.map((requirement) => `- ${requirement.text}`).join("\n");

  return (
    <section aria-labelledby="about-exercise" className="border-t border-border">
      <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-10 sm:px-6">
        <div className="space-y-2">
          <h2 id="about-exercise" className="text-xl font-semibold tracking-tight">
            About this React interview exercise
          </h2>
          <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
            {topic ? (
              <Link href={`/topics/${topic.id}`} className="hover:text-fg">
                {topic.title}
              </Link>
            ) : null}
            <DifficultyBadge difficulty={exercise.difficulty} />
          </p>
        </div>
        <Markdown source={exercise.description} />
        <div className="space-y-2">
          <h3 className="font-semibold tracking-tight">What you will practice</h3>
          <Markdown source={requirements} />
        </div>
        {locked ? null : (
          <p className="text-sm text-muted">
            Write the solution in the editor above, check it against the requirements, and get instant feedback. Your code
            runs in your browser. When AI review is on, submitting also sends it to the reviewer.
          </p>
        )}
        {guides.length > 0 ? (
          <div className="space-y-2">
            <h3 className="font-semibold tracking-tight">Read the guide</h3>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {guides.map((article) => (
                <li key={article.slug}>
                  <Link href={`/blog/${article.slug}`} className="text-accent underline-offset-2 hover:underline">
                    {article.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
