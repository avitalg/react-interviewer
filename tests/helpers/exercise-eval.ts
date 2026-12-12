/* eslint-disable @typescript-eslint/no-explicit-any -- Babel AST nodes are walked loosely in these test-only mutators. */
import { allExercises } from "@/exercises/all";
import { toClientExercise } from "@/exercises/serialize";
import type { Exercise } from "@/exercises/types";
import { evaluateCode, type Evaluation } from "@/lib/review/evaluate";
import { babel, jsdomRunner } from "./sandbox";

export { allExercises };
export const exerciseEntries = allExercises.map((e) => [e.id, e] as const);

export function evaluate(exercise: Exercise, code: string): Promise<Evaluation> {
  return evaluateCode(babel, toClientExercise(exercise), code, jsdomRunner);
}

export function describeFailures(evaluation: Evaluation): string {
  const lines = evaluation.checks.filter((c) => !c.passed).map((c) => `  - [${c.id}] ${c.label}: ${c.message}`);
  if (evaluation.compileError) lines.unshift(`  compile error: ${evaluation.compileError.message}`);
  if (evaluation.crash) lines.unshift(`  crash: ${evaluation.crash}`);
  return lines.join("\n");
}

type Path = { node: any; remove(): void; parentPath: any };

/** Counts and applies single-site mutations to a solution using Babel (formatting is regenerated). */
export type MutationKind = "handler" | "key" | "cleanup" | "deps" | "setter" | "number" | "string";

function isEffectCall(node: any): boolean {
  const callee = node?.callee;
  return node?.type === "CallExpression" && (callee?.name === "useEffect" || callee?.property?.name === "useEffect");
}

function plugin(kind: MutationKind, target: number | null, counter: { n: number }) {
  const hit = (): boolean => {
    const mine = counter.n++;
    return target !== null && mine === target;
  };
  return () => ({
    visitor: {
      JSXAttribute(path: Path) {
        const name = path.node.name?.name;
        if (typeof name !== "string") return;
        if (kind === "handler" && /^on[A-Z]/.test(name) && hit()) path.remove();
        if (kind === "key" && name === "key" && hit()) path.remove();
      },
      ExpressionStatement(path: Path) {
        const call = path.node.expression;
        const name = call?.callee?.name;
        if (kind === "setter" && call?.type === "CallExpression" && typeof name === "string" && /^(set[A-Z]|dispatch$)/.test(name) && hit()) path.remove();
      },
      NumericLiteral(path: Path) {
        if (kind === "number" && hit()) path.node.value = path.node.value + 1;
      },
      StringLiteral(path: Path) {
        const parent = path.parentPath?.node;
        if (kind !== "string" || parent?.type === "ImportDeclaration" || parent?.type === "JSXAttribute") return;
        if (path.node.value.trim() && hit()) path.node.value = path.node.value + "~";
      },
      CallExpression(path: Path) {
        if (!isEffectCall(path.node)) return;
        const [callback, deps] = path.node.arguments;
        if (kind === "deps" && deps && hit()) path.node.arguments = [callback];
        if (kind === "cleanup" && callback?.body?.type === "BlockStatement") {
          const body = callback.body.body as any[];
          const index = body.findIndex(
            (s) => s.type === "ReturnStatement" && ["ArrowFunctionExpression", "FunctionExpression", "Identifier"].includes(s.argument?.type),
          );
          if (index >= 0 && hit()) body.splice(index, 1);
        }
      },
    },
  });
}

export function countMutations(code: string, kind: MutationKind): number {
  const counter = { n: 0 };
  babel.transform(code, { filename: "App.jsx", sourceType: "module", plugins: ["syntax-jsx", plugin(kind, null, counter)] });
  return counter.n;
}

export function mutate(code: string, kind: MutationKind, index: number): string {
  const counter = { n: 0 };
  const result = babel.transform(code, { filename: "App.jsx", sourceType: "module", plugins: ["syntax-jsx", plugin(kind, index, counter)] });
  return result.code ?? "";
}
