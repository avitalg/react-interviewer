import { describe, expect, it } from "vitest";
import { allExercises } from "@/exercises/all";
import { toClientExercise } from "@/exercises/serialize";
import type { Check } from "@/exercises/types";
import { evaluateCode } from "@/lib/review/evaluate";
import { babel, jsdomRunner } from "./helpers/sandbox";

/** Other ways to solve an exercise than its reference solution, and mistakes the checks have to catch. */
type Edit = [from: string | RegExp, to: string];

function exercise(id: string) {
  return allExercises.find((item) => item.id === id)!;
}

async function grade(id: string, edits: Edit[]) {
  let code = exercise(id).referenceSolution;
  for (const [from, to] of edits) {
    const next = code.replace(from, () => to);
    expect(next, `edit did not apply: ${from}`).not.toBe(code);
    code = next;
  }
  const evaluation = await evaluateCode(babel, toClientExercise(exercise(id)), code, jsdomRunner);
  const failed = evaluation.checks.filter((check) => !check.passed).map((check) => `${check.id}: ${check.message}`);
  return { verdict: evaluation.verdict, failed: failed.join("\n") };
}

const signalListeners: Edit[] = [
  [
    "window.addEventListener('online', handleOnline);",
    "const controller = new AbortController();\n    window.addEventListener('online', handleOnline, { signal: controller.signal });",
  ],
  [
    "window.addEventListener('offline', handleOffline);",
    "window.addEventListener('offline', handleOffline, { signal: controller.signal });",
  ],
];
const removals = /return \(\) => \{\s*window\.removeEventListener[\s\S]*?\};/;

const correct: [string, string, Edit[]][] = [
  ["jsx-file-tree", "name wrapped in a span", [["      {node.name}\n", "      <span>{node.name}</span>\n"]]],
  ["jsx-comment-thread", "bold author", [["{comment.author}: {comment.text}", "<strong>{comment.author}</strong>: {comment.text}"]]],
  ["jsx-comment-thread", "body in a paragraph", [["{comment.author}: {comment.text}", "<p>{comment.author}: {comment.text}</p>"]]],
  ["props-render-prop", "bold product name", [["{product.name} —", "<strong>{product.name}</strong> —"]]],
  ["effects-online-status", "AbortController cleanup", [...signalListeners, [removals, "return () => controller.abort();"]]],
];

const wrong: [string, string, Edit[]][] = [
  ["jsx-file-tree", "flat list instead of a tree", [["<ul>\n          {node.children", "<>\n          {node.children"], ["))}\n        </ul>", "))}\n        </>"]]],
  ["jsx-comment-thread", "flat replies", [["<ul>\n          {replies", "<>\n          {replies"], ["))}\n        </ul>", "))}\n        </>"]]],
  ["props-render-prop", "List ignores renderItem", [["{renderItem(item)}", "{item.name}"]]],
  ["effects-online-status", "AbortController never aborted", [...signalListeners, [removals, "return () => {};"]]],
  ["state-tic-tac-toe", "only rows win", [[/\[0, 3, 6\],[\s\S]*?\[2, 4, 6\],\n/, ""]]],
  ["state-tic-tac-toe", "no column wins", [[/\[0, 3, 6\],\s*\[1, 4, 7\],\s*\[2, 5, 8\],\n/, ""]]],
  ["state-tic-tac-toe", "one column missing", [["[1, 4, 7],", ""]]],
  ["state-tic-tac-toe", "one diagonal missing", [["[2, 4, 6],", ""]]],
];

describe("other correct solutions pass", () => {
  it.each(correct)("%s: %s", async (id, _name, edits) => {
    const result = await grade(id, edits);
    expect(result.verdict, result.failed).toBe("pass");
  });
});

describe("wrong solutions do not pass", () => {
  it.each(wrong)("%s: %s", async (id, _name, edits) => {
    expect((await grade(id, edits)).verdict).not.toBe("pass");
  });
});

describe("useControllableState reference solution", () => {
  async function run(check: Extract<Check, { kind: "runtime" }>["run"]) {
    const item = exercise("hooks-controllable-state");
    const client = toClientExercise({ ...item, checks: [{ id: "extra", requirementId: "hook", label: "extra", kind: "runtime", run: check }] });
    const evaluation = await evaluateCode(babel, client, item.referenceSolution, jsdomRunner);
    expect(evaluation.checks[0]?.message).toBeUndefined();
  }

  it("applies two functional updates in a row", async () => {
    await run(async (t) => {
      const hook = await t.renderHook<[number, (next: (n: number) => number) => void]>(() =>
        t.exports.useControllableState({ defaultValue: 0 }),
      );
      await t.act(() => {
        hook.result.current[1]((n) => n + 1);
        hook.result.current[1]((n) => n + 1);
      });
      t.expect(hook.result.current[0], "Value after two updates").toBe(2);
    });
  });

  it("goes back to the parent's value when the parent turns a change down", async () => {
    await run(async (t) => {
      const seen: number[] = [];
      const hook = await t.renderHook<[number, (next: (n: number) => number) => void]>(() =>
        t.exports.useControllableState({ value: 0, onChange: (next: number) => seen.push(next) }),
      );
      await t.act(() => {
        hook.result.current[1]((n) => n + 1);
        hook.result.current[1]((n) => n + 1);
      });
      await t.act(() => hook.result.current[1]((n) => n + 1));
      t.expect(seen, "onChange calls").toEqual([1, 2, 1]);
    });
  });
});
