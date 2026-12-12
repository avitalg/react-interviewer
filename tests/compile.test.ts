import { describe, expect, it } from "vitest";
import { compileWith, toCompileError } from "@/lib/compile";
import { babel } from "./helpers/sandbox";

const ok = (code: string) => {
  const result = compileWith(babel, code);
  if (!result.ok) throw new Error(result.error.message);
  return result.js;
};
const fail = (code: string) => {
  const result = compileWith(babel, code);
  if (result.ok) throw new Error("expected a compile error");
  return result.error;
};

describe("compileWith", () => {
  it("compiles JSX to classic React.createElement calls", () => {
    const js = ok("export default function App() { return <div className=\"x\">hi</div>; }");
    expect(js).toContain("React.createElement");
    expect(js).not.toContain("<div");
  });

  it("turns ES modules into CommonJS for the sandbox", () => {
    const js = ok("import { useState } from 'react';\nexport default function App() { return null; }");
    expect(js).toContain("require(");
    expect(js).toContain("exports.default");
    expect(js).not.toMatch(/^import /m);
  });

  it("keeps line numbers (retainLines)", () => {
    const js = ok("const a = 1;\n\n\nconst b = <i/>;");
    expect(js.split("\n").findIndex((line) => line.includes("createElement"))).toBe(3);
  });

  it("handles fragments, spreads and hooks", () => {
    expect(() => ok("const A = (p) => <><b {...p} /></>;")).not.toThrow();
  });

  it("compiles an empty file to just the strict-mode prologue", () => {
    expect(ok("")).toBe('"use strict";');
  });

  it("reports a syntax error with 1-based line and column and a code frame (PREVIEW-003)", () => {
    const error = fail("const a = 1;\nconst b = <div>;\n");
    expect(error.line).toBe(2);
    expect(error.column).toBeGreaterThanOrEqual(1);
    expect(error.message).not.toMatch(/\(\d+:\d+\)\s*$/);
    expect(error.message).not.toContain("App.jsx");
    expect(error.frame).toContain("const b");
  });

  it("reports an unclosed JSX tag", () => {
    expect(fail("export default () => <div>").message).toMatch(/./);
  });

  it.each(["import('x')", "const m = await import('./y.js')", "import('x').then(console.log)"])(
    "rejects dynamic import: %s (PREVIEW-014)",
    (code) => {
      expect(fail(code).message).toContain("Dynamic import() is not allowed.");
    },
  );

  it("still allows static imports and the word import in strings", () => {
    expect(() => ok("import React from 'react';\nconst s = 'import(x)';")).not.toThrow();
  });
});

describe("toCompileError", () => {
  it("strips the filename prefix and trailing position", () => {
    const error = toCompileError({ message: "App.jsx: Unexpected token (3:5)\n\n> 3 | oops", loc: { line: 3, column: 4 } });
    expect(error).toEqual({ message: "Unexpected token", line: 3, column: 5, frame: "> 3 | oops" });
  });

  it("handles errors without a location or frame", () => {
    expect(toCompileError(new Error("plain"))).toEqual({ message: "plain", line: undefined, column: undefined, frame: undefined });
  });

  it("handles non-error values", () => {
    expect(toCompileError("just a string").message).toBe("just a string");
    expect(toCompileError(undefined).message).toBe("undefined");
  });
});
