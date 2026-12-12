import { describe, expect, it } from "vitest";
import { compileWith } from "@/lib/compile";
import { countMutations, describeFailures, evaluate, exerciseEntries, mutate, type MutationKind } from "./helpers/exercise-eval";
import { babel } from "./helpers/sandbox";

/** Valid solutions written a different way must still pass. */
const variants: { name: string; apply: (code: string) => string | null }[] = [
  { name: "Windows line endings (CRLF)", apply: (c) => c.replace(/\n/g, "\r\n") },
  { name: "no trailing newline, extra leading blank lines and comments", apply: (c) => `// my solution\n\n\n/* header */\n${c.trimEnd()}` },
  { name: "tabs instead of two-space indentation", apply: (c) => c.replace(/^( {2})+/gm, (m) => "\t".repeat(m.length / 2)) },
  {
    name: "React namespace (import React; React.useState)",
    apply: (c) => {
      const match = c.match(/import\s*\{([^}]*)\}\s*from\s*['"]react['"];?/);
      if (!match) return null;
      const names = match[1].split(",").map((n) => n.trim()).filter(Boolean);
      let out = c.replace(match[0], "import React from 'react';");
      for (const name of names) out = out.replace(new RegExp(`(?<![.\\w])${name}(?=\\s*[(<.]|\\b)`, "g"), `React.${name}`);
      return out;
    },
  },
  {
    name: "named function component exported at the bottom",
    apply: (c) => (/export default function (\w+)/.test(c) ? c.replace(/export default function (\w+)/, "function $1") + `\nexport default ${c.match(/export default function (\w+)/)![1]};\n` : null),
  },
];

/** Things users submit by accident. None may pass, and evaluating them must never throw. */
const junk: [string, string][] = [
  ["empty code", ""],
  ["only a comment", "// TODO"],
  ["no default export", "export function App() { return <div>hi</div>; }"],
  ["default export is not a component", "export default 42;"],
  ["component returns null", "export default function App() { return null; }"],
  ["component returns undefined", "export default function App() {}"],
  ["component throws while rendering", "export default function App() { throw new Error('boom'); }"],
  ["syntax error", "export default function App() { return <div>; }"],
  ["dynamic import", "export default function App() { import('x'); return null; }"],
];

describe.each(exerciseEntries)("%s submissions", (_id, exercise) => {
  it("starter and reference solution compile", () => {
    for (const code of [exercise.starterCode, exercise.referenceSolution]) {
      const result = compileWith(babel, code);
      expect(result.ok, result.ok ? "" : result.error.message).toBe(true);
    }
  });

  it("the reference solution passes on repeated submits (no flakiness)", async () => {
    for (let run = 0; run < 3; run++) {
      const evaluation = await evaluate(exercise, exercise.referenceSolution);
      expect(evaluation.verdict, `run ${run + 1}\n${describeFailures(evaluation)}`).toBe("pass");
    }
  });

  it("every requirement is marked passed for the reference and at least one fails for the starter", async () => {
    const reference = await evaluate(exercise, exercise.referenceSolution);
    expect(reference.requirements.map((r) => r.status)).toEqual(exercise.requirements.map(() => "pass"));
    const starter = await evaluate(exercise, exercise.starterCode);
    expect(starter.requirements.some((r) => r.status === "fail")).toBe(true);
  });

  it.each(variants.map((v) => [v.name, v] as const))("a correct solution still passes: %s", async (_name, variant) => {
    const code = variant.apply(exercise.referenceSolution);
    if (code === null) return; // not applicable to this exercise
    const evaluation = await evaluate(exercise, code);
    expect(evaluation.verdict, describeFailures(evaluation)).toBe("pass");
  });

  it.each(junk)("does not pass and does not throw: %s", async (_name, code) => {
    const evaluation = await evaluate(exercise, code);
    expect(evaluation.verdict).not.toBe("pass");
    expect(evaluation.requirements).toHaveLength(exercise.requirements.length);
    expect(evaluation.checks).toHaveLength(exercise.checks.length);
  });

  it("a compile error fails every requirement and reports the position", async () => {
    const evaluation = await evaluate(exercise, "export default function App() { return <div>; }");
    expect(evaluation.verdict).toBe("not-yet");
    expect(evaluation.compileError?.line).toBe(1);
    expect(evaluation.requirements.every((r) => r.status === "fail")).toBe(true);
  });

  const kinds: { kind: MutationKind; applies: (rules: string[]) => boolean; why: string }[] = [
    { kind: "handler", applies: () => true, why: "removing an event handler" },
    { kind: "key", applies: (r) => r.includes("listItemsHaveKeys") || r.includes("noIndexAsKey"), why: "removing a list key" },
    { kind: "cleanup", applies: (r) => r.includes("effectHasCleanup"), why: "removing an effect cleanup" },
    { kind: "deps", applies: (r) => r.includes("effectHasDepsArray") || r.includes("effectDepsComplete"), why: "removing an effect dependency array" },
  ];
  const rules = exercise.checks.flatMap((c) => (c.kind === "static" ? [c.rule.rule] : []));

  for (const { kind, applies, why } of kinds) {
    const count = applies(rules) ? countMutations(exercise.referenceSolution, kind) : 0;
    it.skipIf(count === 0)(`a broken solution is rejected: ${why} (${count} site${count === 1 ? "" : "s"})`, async () => {
      const survivors: string[] = [];
      for (let i = 0; i < count; i++) {
        const evaluation = await evaluate(exercise, mutate(exercise.referenceSolution, kind, i));
        if (evaluation.verdict === "pass") survivors.push(`${kind} #${i}`);
      }
      expect(survivors, `these broken variants were accepted: ${survivors.join(", ")}`).toEqual([]);
    });
  }
});

/** Broken solutions that earlier versions of these checks wrongly accepted. */
describe("regressions: weak checks that used to pass broken code", () => {
  const byId = (id: string) => exerciseEntries.find(([e]) => e === id)![1];
  const cases: [string, string, (code: string) => string][] = [
    ["hooks-use-fetch", "loading is not set back to true when the url changes", (c) => c.replace("    setLoading(true);\n", "")],
    ["hooks-use-hover", "the effect has an early `return undefined` but no cleanup", (c) => c.replace(/\n {4}return \(\) => \{[\s\S]*?\n {4}\};/, "")],
    ["perf-usecallback", "the Note input has no onChange (typing does nothing)", (c) => c.replace(" onChange={(e) => setNote(e.target.value)}", "")],
    ["perf-usememo-filter", "the Dark mode checkbox has no onChange", (c) => c.replace(" onChange={(e) => setDark(e.target.checked)}", "")],
    ["state-reset-key", "the reset is done with a useEffect instead of a key", (c) => c.replace("<ProfileEditor key={userId} />", "<ProfileEditor />")],
    ["lists-toggle-selected", "list items have no key", (c) => c.replace(" key={person.id}", "")],
    ["forms-guest-list", "rows have no key", (c) => c.replace(" key={guest.id}", "")],
  ];
  it.each(cases)("%s: rejects code where %s", async (id, _what, breakIt) => {
    const exercise = byId(id);
    const broken = breakIt(exercise.referenceSolution);
    expect(broken, "the mutation must change the code").not.toBe(exercise.referenceSolution);
    const evaluation = await evaluate(exercise, broken);
    expect(evaluation.verdict).not.toBe("pass");
  });
});

describe("exercise data consistency", () => {
  it.each(exerciseEntries)("%s: every requirement is covered by at least one check", (_id, exercise) => {
    const covered = new Set(exercise.checks.map((c) => c.requirementId));
    expect(exercise.requirements.filter((r) => !covered.has(r.id)).map((r) => r.id)).toEqual([]);
  });

  it.each(exerciseEntries)("%s: requirements that name a hook or API have a matching check", (_id, exercise) => {
    const staticRules = exercise.checks.flatMap((c) => (c.kind === "static" ? [c.rule] : []));
    const hooksChecked = new Set(staticRules.flatMap((r) => (r.rule === "usesHook" ? [r.hook] : [])));
    const text = exercise.requirements.map((r) => r.text).join("\n");
    // hooks-use-toggle names useCallback, but its runtime check verifies the real requirement (stable identity).
    const behavioural: Record<string, string[]> = { "hooks-use-toggle": ["useCallback"] };
    for (const hook of ["useMemo", "useCallback", "useRef", "useReducer", "useContext"]) {
      if (behavioural[exercise.id]?.includes(hook)) continue;
      if (new RegExp(`\`${hook}\``).test(text) && !/not|don't|instead of/i.test(text.split("\n").find((l) => l.includes(hook)) ?? "")) {
        expect(hooksChecked.has(hook), `${hook} is required but not checked`).toBe(true);
      }
    }
    if (/`React\.memo`/.test(text)) expect(staticRules.some((r) => r.rule === "usesReactMemo")).toBe(true);
    if (/`createContext`/.test(text)) expect(staticRules.some((r) => r.rule === "createsContext")).toBe(true);
    if (/as the `key`|stable id for its `key`/.test(text)) {
      expect(staticRules.some((r) => r.rule === "listItemsHaveKeys"), "keys are required but a missing key is not caught").toBe(true);
    }
    if (/`key=\{/.test(text)) {
      expect(staticRules.some((r) => r.rule === "componentHasKey"), "a key remount is required but not checked").toBe(true);
    }
  });
});
