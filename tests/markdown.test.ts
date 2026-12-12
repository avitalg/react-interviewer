import { describe, expect, it } from "vitest";
import { getHeadings, parseMarkdown, slugify } from "@/blog/markdown";

describe("slugify", () => {
  it.each([
    ["Hello World", "hello-world"],
    ["  --Trim me--  ", "trim-me"],
    ["`useEffect` cleanup", "useeffect-cleanup"],
    ["What's new? (React 19)", "what-s-new-react-19"],
    ["", ""],
    ["!!!", ""],
    ["Ünïcode", "n-code"],
  ])("%j -> %j", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});

describe("parseMarkdown edge cases (BLOG-006)", () => {
  it("returns no blocks for empty or whitespace input", () => {
    expect(parseMarkdown("")).toEqual([]);
    expect(parseMarkdown("  \n\n  ")).toEqual([]);
  });

  it("normalizes CRLF line endings", () => {
    expect(parseMarkdown("## A\r\n\r\ntext\r\nmore")).toEqual([
      { type: "h2", text: "A", id: "a" },
      { type: "p", text: "text more" },
    ]);
  });

  it("joins wrapped paragraph lines and splits on blank lines", () => {
    expect(parseMarkdown("one\ntwo\n\nthree")).toEqual([
      { type: "p", text: "one two" },
      { type: "p", text: "three" },
    ]);
  });

  it("ends a paragraph where a block starts", () => {
    const types = parseMarkdown("text\n- item\n## Head\n```\ncode\n```").map((b) => b.type);
    expect(types).toEqual(["p", "ul", "h2", "code"]);
  });

  it("treats an unterminated code fence as code until the end without crashing", () => {
    expect(parseMarkdown("```js\nconst a = 1;\nmore")).toEqual([{ type: "code", lang: "js", code: "const a = 1;\nmore" }]);
  });

  it("keeps the language of a fence and blank lines inside code", () => {
    expect(parseMarkdown("```jsx\na\n\nb\n```")).toEqual([{ type: "code", lang: "jsx", code: "a\n\nb" }]);
  });

  it("does not parse markdown inside code fences", () => {
    expect(parseMarkdown("```\n## not a heading\n- not a list\n```")).toEqual([
      { type: "code", lang: "", code: "## not a heading\n- not a list" },
    ]);
  });

  it("makes heading ids unique", () => {
    const ids = parseMarkdown("## Same\n## Same\n### Same\n## Other").map((b) => (b as { id: string }).id);
    expect(ids).toEqual(["same", "same-2", "same-3", "other"]);
  });

  it("falls back to 'section' for headings with no slug characters", () => {
    const ids = parseMarkdown("## !!!\n## ???").map((b) => (b as { id: string }).id);
    expect(ids).toEqual(["section", "section-2"]);
  });

  it("only recognizes ## and ### headings; # and #### are paragraphs", () => {
    expect(parseMarkdown("# Title\n\n#### Deep").map((b) => b.type)).toEqual(["p", "p"]);
    expect(parseMarkdown("##NoSpace")).toEqual([{ type: "p", text: "##NoSpace" }]);
  });

  it("groups consecutive list items and numbers ignore their actual values", () => {
    expect(parseMarkdown("- a\n- b\n\n1. x\n7. y")).toEqual([
      { type: "ul", items: ["a", "b"] },
      { type: "ol", items: ["x", "y"] },
    ]);
  });

  it("does not support nested or indented list items (they join the paragraph)", () => {
    expect(parseMarkdown("- a\n  - nested").map((b) => b.type)).toEqual(["ul", "p"]);
  });

  it("parses a table without a separator row, treating the first row as headers", () => {
    expect(parseMarkdown("| A | B |\n| 1 | 2 |")).toEqual([{ type: "table", headers: ["A", "B"], rows: [["1", "2"]] }]);
  });

  it("parses alignment separators and tables without outer pipes on the separator", () => {
    expect(parseMarkdown("| A | B |\n|:---|---:|\n| 1 | 2 |")).toEqual([{ type: "table", headers: ["A", "B"], rows: [["1", "2"]] }]);
  });

  it("returns a header-only table with no body rows", () => {
    expect(parseMarkdown("| A | B |\n| --- | --- |")).toEqual([{ type: "table", headers: ["A", "B"], rows: [] }]);
  });

  it("does not split a table on pipes inside code spans (known limitation)", () => {
    const [table] = parseMarkdown("| A | B |\n| --- | --- |\n| `a|b` | c |") as { rows: string[][] }[];
    expect(table.rows[0]).toEqual(["`a", "b`", "c"]);
  });

  it("does not recognize a one-column separator, so it shows up as a body row (known limitation)", () => {
    expect(parseMarkdown("| A |\n| --- |\n| 1 |")).toEqual([{ type: "table", headers: ["A"], rows: [["---"], ["1"]] }]);
  });

  it("parses an image with empty alt text", () => {
    expect(parseMarkdown("![](/x.png)")).toEqual([{ type: "image", alt: "", src: "/x.png" }]);
  });

  it("treats an image with trailing text as a paragraph", () => {
    expect(parseMarkdown("![a](/x.png) trailing")[0].type).toBe("p");
  });

  it("keeps stray markup in paragraphs as plain text", () => {
    expect(parseMarkdown("**unbalanced and `open")).toEqual([{ type: "p", text: "**unbalanced and `open" }]);
  });
});

describe("getHeadings", () => {
  it("returns only h2 headings with their ids", () => {
    expect(getHeadings("## One\n### Sub\n## Two")).toEqual([
      { id: "one", text: "One" },
      { id: "two", text: "Two" },
    ]);
  });

  it("returns nothing for text without headings", () => {
    expect(getHeadings("just text")).toEqual([]);
  });
});
