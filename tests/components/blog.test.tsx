import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ArticleCard, formatArticleDate } from "@/components/blog/ArticleCard";
import { ArticleToc, Markdown } from "@/components/blog/Markdown";

afterEach(() => vi.restoreAllMocks());

describe("Markdown", () => {
  it("renders headings with ids, paragraphs, lists and code (BLOG-002)", () => {
    const { container } = render(
      <Markdown source={"## First part\n\nHello world.\n\n### Detail\n\n- one\n- two\n\n1. a\n2. b\n\n```\nconst x = 1;\n```"} />,
    );
    expect(screen.getByRole("heading", { level: 2, name: "First part" })).toHaveAttribute("id", "first-part");
    expect(screen.getByRole("heading", { level: 3, name: "Detail" })).toHaveAttribute("id", "detail");
    expect(screen.getByText("Hello world.")).toBeInTheDocument();
    expect(screen.getAllByRole("list")).toHaveLength(2);
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(container.querySelector("ol")).toBeInTheDocument();
    expect(container.querySelector("pre code")).toHaveTextContent("const x = 1;");
  });

  it("renders inline code and bold", () => {
    render(<Markdown source={"Use `useState` and **really** mean it."} />);
    expect(screen.getByText("useState").tagName).toBe("CODE");
    expect(screen.getByText("really").tagName).toBe("STRONG");
  });

  it("renders internal links as links and external ones with rel=noreferrer (BLOG-009)", () => {
    render(<Markdown source={"See [the exercise](/exercise/use-toggle) and [React docs](https://react.dev/learn)."} />);
    expect(screen.getByRole("link", { name: "the exercise" })).toHaveAttribute("href", "/exercise/use-toggle");
    const external = screen.getByRole("link", { name: "React docs" });
    expect(external).toHaveAttribute("href", "https://react.dev/learn");
    expect(external).toHaveAttribute("rel", "noreferrer");
  });

  it("renders tables with headers, rows and inline formatting", () => {
    render(<Markdown source={"| Effect | Cleanup |\n| --- | --- |\n| `setInterval` | `clearInterval` |\n| listener | **remove** |"} />);
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Effect", "Cleanup"]);
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getByText("clearInterval").tagName).toBe("CODE");
  });

  it("renders images with alt text and lazy loading (BLOG-008)", () => {
    render(<Markdown source={"![Lifecycle diagram](/blog/diagram.svg)"} />);
    const img = screen.getByRole("img", { name: "Lifecycle diagram" });
    expect(img).toHaveAttribute("src", "/blog/diagram.svg");
    expect(img).toHaveAttribute("loading", "lazy");
  });

  it("renders nothing for empty source and applies a custom className", () => {
    const { container } = render(<Markdown source="" className="custom" />);
    expect(container.firstElementChild).toHaveClass("custom");
    expect(container.firstElementChild).toBeEmptyDOMElement();
  });

  it("does not render HTML from the source as markup", () => {
    const { container } = render(<Markdown source={"<script>alert(1)</script> and <b>bold</b>"} />);
    expect(container.querySelector("script")).toBeNull();
    expect(container.querySelector("b")).toBeNull();
    expect(container).toHaveTextContent("<script>alert(1)</script>");
  });

  it("does not crash on unterminated code, unbalanced bold or a header-only table", () => {
    expect(() => render(<Markdown source={"```\nopen\n\n**bold\n\n| A |\n| --- |"} />)).not.toThrow();
  });

  it("warns about duplicate table header names (React key collision)", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    render(<Markdown source={"| Same | Same |\n| --- | --- |\n| 1 | 2 |"} />);
    // BUG: <th key={header}> collides when two headers are equal. Flip this when the key is fixed.
    expect(error.mock.calls.some((call) => String(call[0]).includes("same key"))).toBe(true);
  });

  it("does not turn a javascript: link into a working script URL (BUG-12)", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<Markdown source={"[click](javascript:alert(1))"} />);
    const href = screen.getByRole("link", { name: "click" }).getAttribute("href") ?? "";
    // React 19 rewrites javascript: URLs into a throwing stub; the app itself doesn't filter the scheme.
    expect(href).not.toBe("javascript:alert(1");
  });
});

describe("ArticleToc (BLOG-003)", () => {
  it("lists h2 headings as anchors when there are at least three", () => {
    render(<ArticleToc source={"## One\n\n## `Two`\n\n## Three\n\n### Not listed"} />);
    const nav = screen.getByRole("navigation", { name: "On this page" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((l) => l.textContent)).toEqual(["One", "Two", "Three"]);
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["#one", "#two", "#three"]);
  });

  it("renders nothing with fewer than three headings", () => {
    const { container } = render(<ArticleToc source={"## One\n\n## Two"} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("uses ids that match the headings Markdown renders", () => {
    const source = "## Same\n\n## Same\n\n## Other";
    const { container } = render(
      <>
        <ArticleToc source={source} />
        <Markdown source={source} />
      </>,
    );
    for (const a of screen.getAllByRole("link")) {
      const id = a.getAttribute("href")!.slice(1);
      expect(container.querySelector(`h2[id="${id}"]`)).toBeInTheDocument();
    }
  });
});

describe("ArticleCard and formatArticleDate", () => {
  it("formats dates without timezone shifts", () => {
    expect(formatArticleDate("2026-01-01")).toBe("Jan 1, 2026");
    expect(formatArticleDate("2026-12-31")).toBe("Dec 31, 2026");
    expect(formatArticleDate("2026-03-05")).toBe("Mar 5, 2026");
  });

  it("renders a link card with date, first tag, title and description (BLOG-001)", () => {
    render(<ArticleCard href="/blog/x" title="A title" description="A description." date="2026-03-05" tags={["hooks", "state"]} />);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/blog/x");
    expect(within(link).getByText("Mar 5, 2026")).toHaveAttribute("datetime", "2026-03-05");
    expect(within(link).getByText("hooks")).toBeInTheDocument();
    expect(within(link).queryByText("state")).not.toBeInTheDocument();
    expect(within(link).getByText("A title").tagName).toBe("P");
    expect(within(link).getByText("A description.")).toBeInTheDocument();
  });

  it("can render the title as an h2", () => {
    render(<ArticleCard href="/blog/x" title="Heading title" description="d" date="2026-03-05" tags={["t"]} heading="h2" />);
    expect(screen.getByRole("heading", { level: 2, name: "Heading title" })).toBeInTheDocument();
  });

  it("does not crash with no tags", () => {
    expect(() => render(<ArticleCard href="/blog/x" title="t" description="d" date="2026-03-05" tags={[]} />)).not.toThrow();
  });
});
