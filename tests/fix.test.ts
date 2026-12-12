import { describe, expect, it } from "vitest";
import {
  applyTextEdits,
  changedLineCount,
  changedLineRatio,
  diffCode,
  lineEditsToTextEdits,
  toEditorChanges,
  withContext,
  type LineEdit,
} from "@/lib/fix";

const edit = (startLine: number, endLine: number, replacement: string): LineEdit => ({ startLine, endLine, replacement, reason: "r" });
const apply = (code: string, ...edits: LineEdit[]) => applyTextEdits(code, lineEditsToTextEdits(code, edits)).code;

describe("lineEditsToTextEdits edge cases", () => {
  const code = "a\nb\nc";

  it("replaces the first and last lines", () => {
    expect(apply(code, edit(1, 1, "A"))).toBe("A\nb\nc");
    expect(apply(code, edit(3, 3, "C"))).toBe("a\nb\nC");
  });

  it("replaces the whole file", () => {
    expect(apply(code, edit(1, 3, "x\ny"))).toBe("x\ny");
  });

  it("clamps out-of-range lines", () => {
    expect(apply(code, edit(0, 1, "A"))).toBe("A\nb\nc");
    expect(apply(code, edit(3, 99, "C"))).toBe("a\nb\nC");
    expect(apply(code, edit(-5, -1, "x\n"))).toBe("x\na\nb\nc");
  });

  it("appends past the end when startLine is beyond the file", () => {
    expect(apply("a\n", edit(10, 10, "z"))).toContain("z");
  });

  it("inserts before a line when endLine < startLine, adding a trailing newline", () => {
    expect(apply(code, edit(2, 1, "new"))).toBe("a\nnew\nb\nc");
    expect(apply(code, edit(2, 1, "new\n"))).toBe("a\nnew\nb\nc");
  });

  it("deletes lines with an empty replacement", () => {
    expect(apply(code, edit(2, 2, ""))).toBe("a\n\nc");
  });

  it("normalizes CRLF in replacements and drops one trailing newline", () => {
    expect(apply(code, edit(2, 2, "x\r\ny\r\n"))).toBe("a\nx\ny\nc");
  });

  it("keeps the reason", () => {
    expect(lineEditsToTextEdits(code, [edit(1, 1, "A")])[0].reason).toBe("r");
  });

  it("returns nothing for no edits", () => {
    expect(lineEditsToTextEdits(code, [])).toEqual([]);
  });
});

describe("applyTextEdits edge cases", () => {
  it("returns the code unchanged with no edits", () => {
    expect(applyTextEdits("abc", [])).toEqual({ code: "abc", applied: [] });
  });

  it("sorts unsorted edits and applies them against original offsets", () => {
    const result = applyTextEdits("abcdef", [
      { start: 4, end: 5, text: "E", reason: "" },
      { start: 0, end: 1, text: "AAA", reason: "" },
    ]);
    expect(result.code).toBe("AAAbcdEf");
    expect(result.applied).toHaveLength(2);
  });

  it("allows touching edits but drops overlapping ones", () => {
    const touching = applyTextEdits("abcd", [
      { start: 0, end: 2, text: "X", reason: "" },
      { start: 2, end: 4, text: "Y", reason: "" },
    ]);
    expect(touching.code).toBe("XY");
    const overlap = applyTextEdits("abcd", [
      { start: 0, end: 3, text: "X", reason: "" },
      { start: 2, end: 4, text: "Y", reason: "" },
    ]);
    expect(overlap.code).toBe("Xd");
    expect(overlap.applied).toHaveLength(1);
  });

  it("does not mutate its inputs", () => {
    const edits = [{ start: 1, end: 2, text: "Z", reason: "" }, { start: 0, end: 1, text: "Y", reason: "" }];
    const copy = structuredClone(edits);
    applyTextEdits("abc", edits);
    expect(edits).toEqual(copy);
  });
});

describe("diffCode", () => {
  it("is all context for identical code", () => {
    const lines = diffCode("a\nb\n", "a\nb\n");
    expect(lines.every((l) => l.type === "context")).toBe(true);
    expect(lines).toHaveLength(2);
  });

  it("is empty for two empty strings", () => {
    expect(diffCode("", "")).toEqual([]);
  });

  it("marks everything as added from empty and removed to empty", () => {
    expect(diffCode("", "a\nb").map((l) => l.type)).toEqual(["add", "add"]);
    expect(diffCode("a\nb", "").map((l) => l.type)).toEqual(["remove", "remove"]);
  });

  it("numbers a replaced line on both sides", () => {
    const lines = diffCode("a\nb\nc", "a\nB\nc");
    expect(lines.find((l) => l.type === "remove")).toMatchObject({ text: "b", oldLine: 2 });
    expect(lines.find((l) => l.type === "add")).toMatchObject({ text: "B", newLine: 2 });
  });
});

describe("withContext", () => {
  const many = Array.from({ length: 30 }, (_, i) => `l${i}`).join("\n");

  it("keeps everything when the diff is small", () => {
    const lines = diffCode("a\nb", "a\nc");
    expect(withContext(lines)).toHaveLength(lines.length);
  });

  it("collapses unchanged runs and reports how many lines are hidden", () => {
    const changed = many.replace("l15", "CHANGED");
    const result = withContext(diffCode(many, changed), 2);
    const gaps = result.filter((l) => l.type === "gap");
    expect(gaps).toHaveLength(2);
    expect(gaps.map((g) => (g as { hidden: number }).hidden).reduce((a, b) => a + b, 0)).toBe(30 - 1 - 4);
  });

  it("collapses a diff with no changes into a single gap", () => {
    expect(withContext(diffCode(many, many))).toEqual([{ type: "gap", hidden: 30 }]);
  });

  it("returns nothing for no lines", () => {
    expect(withContext([])).toEqual([]);
  });
});

describe("changedLineCount and changedLineRatio", () => {
  it("counts a replaced line once", () => {
    expect(changedLineCount("a\nb\nc", "a\nB\nc")).toBe(1);
  });

  it("uses the larger of added and removed", () => {
    expect(changedLineCount("a\n", "a\nb\nc\n")).toBe(2);
    expect(changedLineCount("a\nb\nc\n", "a\n")).toBe(2);
  });

  it("counts a final line without a newline as changed when text is appended after it", () => {
    // diffLines sees "a" and "a\n" as different lines, so the old last line counts as replaced.
    expect(changedLineCount("a", "a\nb\nc")).toBe(3);
  });

  it("is zero for identical code", () => {
    expect(changedLineCount("a\nb", "a\nb")).toBe(0);
    expect(changedLineRatio("a\nb", "a\nb")).toBe(0);
  });

  it("gives the share of original lines touched, and never divides by zero", () => {
    expect(changedLineRatio("a\nb\nc\nd", "a\nB\nc\nd")).toBe(0.25);
    expect(changedLineRatio("", "a\nb")).toBe(2);
    expect(changedLineRatio("", "")).toBe(0);
  });
});

describe("toEditorChanges", () => {
  const roundTrip = (before: string, after: string) => {
    const changes = toEditorChanges(before, after);
    let out = before;
    for (const c of [...changes].reverse()) out = out.slice(0, c.from) + c.insert + out.slice(c.to);
    return out;
  };

  it.each([
    ["a\nb\nc\n", "a\nB\nc\n"],
    ["a\nb\nc\n", "a\nc\n"],
    ["a\nc\n", "a\nb\nc\n"],
    ["", "new\n"],
    ["old\n", ""],
    ["a\nb", "a\nb\nc"],
    ["same\n", "same\n"],
    ["a\nb\nc\nd\ne\n", "X\nb\nc\nd\nY\n"],
  ])("reproduces the new code when applied to the old (%j → %j)", (before, after) => {
    expect(roundTrip(before, after)).toBe(after);
  });

  it("returns no changes for identical code", () => {
    expect(toEditorChanges("a\nb\n", "a\nb\n")).toEqual([]);
  });

  it("only touches the changed range", () => {
    expect(toEditorChanges("a\nb\nc\n", "a\nB\nc\n")).toEqual([{ from: 2, to: 4, insert: "B\n" }]);
  });
});
