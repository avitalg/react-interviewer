"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  DesignDraft,
  DesignLevel,
  DesignLevelAnswer,
  DesignPrompt,
  DesignReviewResponse,
  DesignSectionId,
} from "@/system-design/types";
import { trackEvent } from "@/lib/analytics";
import { isStale, saveDraft, useDesignDraft } from "@/lib/design-progress";
import { Button, Textarea } from "@/components/ui";
import { AutocompleteFigure } from "./AutocompleteFigure";
import { DesignText } from "./DesignText";

const levels: DesignLevel[] = ["junior", "mid", "senior"];

const levelLabel: Record<DesignLevel, string> = {
  junior: "Junior",
  mid: "Mid",
  senior: "Senior",
};

function blankDraft(): DesignDraft {
  return { ui: "", api: "", data: "", updatedAt: 0 };
}

export function PromptWorkspace({ prompt }: { prompt: DesignPrompt }) {
  const stored = useDesignDraft(prompt.id);
  const [draft, setDraft] = useState<DesignDraft | null>(null);
  const shown = draft ?? stored ?? blankDraft();
  const [checking, setChecking] = useState(false);
  const [examples, setExamples] = useState<Record<DesignLevel, DesignLevelAnswer> | null>(null);
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [examplesError, setExamplesError] = useState<string | null>(null);
  const [loadingExamples, setLoadingExamples] = useState(false);
  const latest = useRef<DesignDraft | null>(null);
  // Bumped by Reset so a review that was in flight cannot bring the old draft back.
  const generation = useRef(0);

  /** Keeps `latest` in step with every change, so async work reads the newest text, not a stale render. */
  const commit = useCallback((next: DesignDraft) => {
    latest.current = next;
    setDraft(next);
  }, []);

  const persist = useCallback(() => {
    if (!latest.current) return;
    saveDraft(prompt.id, latest.current);
  }, [prompt.id]);

  useEffect(() => {
    if (!draft) return;
    const id = window.setTimeout(persist, 500);
    return () => window.clearTimeout(id);
  }, [draft, persist]);

  useEffect(() => {
    window.addEventListener("pagehide", persist);
    return () => {
      window.removeEventListener("pagehide", persist);
      persist();
    };
  }, [persist]);

  useEffect(() => {
    trackEvent("design_open", { prompt_id: prompt.id });
  }, [prompt.id]);

  const canSubmit = [shown.ui, shown.api, shown.data].every((value) => value.trim().length > 0);
  const stale = isStale(shown);
  const selectedLevel = shown.solutionLevel ?? "junior";

  function updateField(id: DesignSectionId, value: string) {
    setExamplesOpen(false);
    commit({ ...shown, [id]: value, updatedAt: shown.updatedAt + 1 });
  }

  /** Applies a patch on top of the newest draft, which may have been edited since the click. */
  function withShown(patch: Partial<DesignDraft>): DesignDraft {
    const base = latest.current ?? shown;
    return { ...base, ...patch, updatedAt: base.updatedAt + 1 };
  }

  async function submit() {
    if (!canSubmit || checking) return;
    const snapshot = { ui: shown.ui, api: shown.api, data: shown.data };
    const run = generation.current;
    setChecking(true);
    try {
      const response = await fetch("/api/system-design-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptId: prompt.id, ...snapshot }),
      });
      if (run !== generation.current) return;
      if (!response.ok) {
        commit(
          withShown({
            submittedAt: shown.submittedAt ?? 1,
            placementError: true,
          }),
        );
        trackEvent("design_submit", {
          prompt_id: prompt.id,
          level: "unavailable",
        });
        return;
      }
      const placement = (await response.json()) as DesignReviewResponse;
      if (run !== generation.current) return;
      commit(
        withShown({
          submittedAt: shown.submittedAt ?? 1,
          placementError: undefined,
          assessment: { ...placement, ...snapshot },
        }),
      );
      trackEvent("design_submit", {
        prompt_id: prompt.id,
        level: placement.overall,
      });
    } catch {
      if (run !== generation.current) return;
      commit(
        withShown({
          submittedAt: shown.submittedAt ?? 1,
          placementError: true,
        }),
      );
      trackEvent("design_submit", {
        prompt_id: prompt.id,
        level: "unavailable",
      });
    } finally {
      if (run === generation.current) setChecking(false);
    }
  }

  async function toggleExamples() {
    if (!shown.submittedAt) return;
    if (examplesOpen) {
      setExamplesOpen(false);
      return;
    }
    let solution = examples;
    if (!solution) {
      setLoadingExamples(true);
      setExamplesError(null);
      try {
        const response = await fetch(`/api/system-design-example/${encodeURIComponent(prompt.id)}`);
        if (!response.ok) throw new Error(`Request failed (${response.status})`);
        const body = (await response.json()) as {
          solution: Record<DesignLevel, DesignLevelAnswer>;
        };
        solution = body.solution;
        setExamples(solution);
      } catch (error) {
        setExamplesError(error instanceof Error ? error.message : "Couldn't load the example.");
        return;
      } finally {
        setLoadingExamples(false);
      }
    }
    setExamplesOpen(true);
    trackEvent("design_solution_open", {
      prompt_id: prompt.id,
      level: shown.solutionLevel ?? "junior",
    });
  }

  function selectLevel(level: DesignLevel) {
    commit(withShown({ solutionLevel: level }));
    trackEvent("design_solution_open", { prompt_id: prompt.id, level });
  }

  function reset() {
    const next = blankDraft();
    generation.current += 1;
    commit(next);
    setChecking(false);
    setExamples(null);
    setExamplesOpen(false);
    setExamplesError(null);
    saveDraft(prompt.id, null);
  }

  const answer = examplesOpen && examples ? examples[selectedLevel] : null;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <p className="mb-4 text-sm">
        <Link href="/system-design" className="text-muted transition hover:text-fg">
          System design
        </Link>
      </p>
      <h1 className="text-2xl font-semibold tracking-tight">{prompt.title}</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">{prompt.brief}</p>
      <div className="mt-6">{prompt.figure === "autocomplete" && <AutocompleteFigure />}</div>

      <div className="mt-8 space-y-5">
        {prompt.sections.map((section) => (
          <div key={section.id} className="space-y-1.5">
            <label htmlFor={`${prompt.id}-${section.id}`} className="text-sm font-medium">
              {section.title}
            </label>
            <p id={`${prompt.id}-${section.id}-hint`} className="text-xs leading-relaxed text-muted">
              {section.hint}
            </p>
            <Textarea
              id={`${prompt.id}-${section.id}`}
              value={shown[section.id]}
              aria-describedby={`${prompt.id}-${section.id}-hint`}
              spellCheck={false}
              onChange={(event) => updateField(section.id, event.target.value)}
            />
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button variant="primary" disabled={!canSubmit || checking} onClick={() => void submit()}>
          {checking ? "Submitting…" : "Submit"}
        </Button>
        <Button
          disabled={!shown.submittedAt || loadingExamples}
          aria-describedby={shown.submittedAt ? undefined : "see-answer-hint"}
          onClick={() => void toggleExamples()}
        >
          {examplesOpen ? "Hide answer" : "See answer"}
        </Button>
        <Button
          variant="ghost"
          disabled={!shown.ui && !shown.api && !shown.data && !shown.submittedAt && !shown.assessment}
          onClick={reset}
        >
          Reset
        </Button>
      </div>
      {!shown.submittedAt && (
        <p id="see-answer-hint" className="mt-2 text-xs text-muted">
          Submit your answer to see an example.
        </p>
      )}

      <div aria-live="polite">
        {shown.placementError && (
          <div className="mt-6 rounded-md border border-border bg-surface px-4 py-3 text-sm">
            <p>The level could not be placed.</p>
            <Button className="mt-3" onClick={() => void submit()} disabled={!canSubmit || checking}>
              Retry
            </Button>
          </div>
        )}

        {shown.assessment && (
          <section
            className="mt-6 space-y-3 rounded-md border border-border bg-surface px-4 py-4"
            aria-label="Placement"
          >
            <h2 className="text-base font-semibold">This reads as a {shown.assessment.overall}-level answer.</h2>
            <ul className="flex flex-wrap gap-2 text-xs">
              <LevelChip title="UI components" level={shown.assessment.sections.ui} />
              <LevelChip title="Data model" level={shown.assessment.sections.data} />
              <LevelChip title="API" level={shown.assessment.sections.api} />
            </ul>
            <p className="text-sm leading-relaxed">{shown.assessment.summary}</p>
            <p className="text-sm leading-relaxed text-muted">{shown.assessment.moveUp}</p>
            {stale && <p className="text-sm font-medium">Submit again to update your level.</p>}
          </section>
        )}
      </div>

      {examplesError && (
        <p role="alert" className="mt-4 text-sm text-rose-700 dark:text-rose-400">
          {examplesError}
        </p>
      )}

      {answer && (
        <section className="mt-6 space-y-4 border-t border-border pt-6" aria-label="Example answer">
          <p className="text-sm text-muted">Example answers at three levels. A different split can be just as good.</p>
          <div role="tablist" aria-label="Example level" className="flex gap-1">
            {levels.map((level) => (
              <button
                key={level}
                type="button"
                role="tab"
                aria-selected={level === selectedLevel}
                onClick={() => selectLevel(level)}
                className={`rounded-md border px-3 py-1 text-sm ${
                  level === selectedLevel
                    ? "border-accent bg-surface text-fg"
                    : "border-border text-muted hover:text-fg"
                }`}
              >
                {levelLabel[level]}
              </button>
            ))}
          </div>
          <ExampleBlock title="UI components" text={answer.ui} />
          <ExampleBlock title="Data model" text={answer.data} />
          <ExampleBlock title="API" text={answer.api} />
          <ExampleBlock title="What this level leaves open" text={answer.leavesOpen} />
        </section>
      )}
    </main>
  );
}

function LevelChip({ title, level }: { title: string; level: DesignLevel }) {
  return (
    <li
      aria-label={`${title} ${levelLabel[level]}`}
      className="rounded-full border border-border px-2.5 py-1 text-muted"
    >
      <span className="text-fg">{title}</span> {levelLabel[level]}
    </li>
  );
}

function ExampleBlock({ title, text }: { title: string; text: string }) {
  return (
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <DesignText text={text} />
    </div>
  );
}
