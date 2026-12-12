import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FeedbackPanel } from "@/components/workspace/FeedbackPanel";
import { SuggestedNext } from "@/components/workspace/SuggestedNext";
import { trackEvent } from "@/lib/analytics";
import type { ReviewReport } from "@/lib/review/types";
import { makeFollowing, makeReport } from "./helpers/factories";

function renderPanel(report: ReviewReport | null, props: Partial<Parameters<typeof FeedbackPanel>[0]> = {}) {
  const onApplyFix = vi.fn();
  render(
    <FeedbackPanel
      exerciseId="ex"
      currentTopic="state"
      report={report}
      checking={false}
      currentCode={report?.submittedCode ?? ""}
      onApplyFix={onApplyFix}
      suggestions={[]}
      statuses={{}}
      {...props}
    />,
  );
  return { onApplyFix };
}

const failing = (overrides: Partial<ReviewReport> = {}) =>
  makeReport({
    verdict: "partial",
    requirements: [
      { id: "r1", text: "Shows the `count`", status: "pass", failures: [] },
      {
        id: "r2",
        text: "Increments on click",
        status: "fail",
        failures: [{ id: "c2", requirementId: "r2", label: "Clicking + increments", kind: "runtime", passed: false, message: "Expected 1 but got 0" }],
      },
    ],
    ...overrides,
  });

describe("FeedbackPanel states", () => {
  it("shows the empty state (FEEDBACK-001)", () => {
    renderPanel(null);
    expect(screen.getByText(/to check your solution against the requirements/)).toBeInTheDocument();
  });

  it("shows the checking state (FEEDBACK-002)", () => {
    renderPanel(null, { checking: true });
    expect(screen.getByText("Running checks…")).toBeInTheDocument();
  });

  it("shows a passing verdict (FEEDBACK-003)", () => {
    renderPanel(makeReport());
    const status = screen.getByRole("status");
    expect(within(status).getByText("Pass")).toBeInTheDocument();
    expect(within(status).getByText(/All requirements are met/)).toBeInTheDocument();
    expect(within(status).getByText("(1/1 requirements)")).toBeInTheDocument();
  });

  it("links back home when passing with no suggestions, and lists suggestions otherwise (FEEDBACK-004)", () => {
    const { unmount } = render(
      <FeedbackPanel exerciseId="ex" currentTopic="state" report={makeReport()} checking={false} currentCode="const a = 1;" onApplyFix={vi.fn()} suggestions={[]} statuses={{}} />,
    );
    expect(screen.getByRole("link", { name: "Back to all exercises" })).toHaveAttribute("href", "/");
    unmount();

    renderPanel(makeReport(), { suggestions: [makeFollowing("a"), makeFollowing("b")] });
    expect(screen.getByRole("region", { name: "Suggested next exercises" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Back to all exercises" })).not.toBeInTheDocument();
  });

  it("lists failing requirements with the failure label and message (FEEDBACK-005)", () => {
    renderPanel(failing());
    expect(screen.getByText("Partially correct")).toBeInTheDocument();
    expect(screen.getByText(/Requirement 2:/)).toBeInTheDocument();
    expect(screen.getByText(/Clicking \+ increments\./)).toBeInTheDocument();
    expect(screen.getByText("Expected 1 but got 0")).toBeInTheDocument();
    expect(screen.getByText("(1/2 requirements)")).toBeInTheDocument();
  });

  it("does not offer suggestions or the back link unless the verdict is a pass", () => {
    renderPanel(failing(), { suggestions: [makeFollowing("a")] });
    expect(screen.queryByText("Try next")).not.toBeInTheDocument();
  });

  it("hides empty sections (FEEDBACK-006)", () => {
    renderPanel(makeReport());
    expect(screen.queryByText("What's good")).not.toBeInTheDocument();
    expect(screen.queryByText("React best practices")).not.toBeInTheDocument();
    expect(screen.queryByText(/What's missing or wrong/)).not.toBeInTheDocument();
  });

  it("shows best-practice notes with line numbers, severity and AI badges (FEEDBACK-007)", () => {
    renderPanel(
      makeReport({
        notes: [
          { id: "n1", severity: "warning", text: "Add a key", line: 12 },
          { id: "n2", severity: "info", text: "Prefer a const" },
        ],
        aiNotes: ["Consider `useMemo`"],
      }),
    );
    expect(screen.getByText("L12")).toBeInTheDocument();
    expect(screen.getByText("info")).toBeInTheDocument();
    expect(screen.getByText("AI")).toBeInTheDocument();
    const heading = screen.getByRole("heading", { name: /React best practices/ });
    expect(within(heading).getByText("3")).toBeInTheDocument();
  });

  it("renders issue text as text, not HTML (FEEDBACK-012)", () => {
    const { container } = render(
      <FeedbackPanel
        exerciseId="ex"
        currentTopic="state"
        report={makeReport({ verdict: "not-yet", issues: [{ text: "<img src=x onerror=alert(1)> and **unbalanced" }] })}
        checking={false}
        currentCode="const a = 1;"
        onApplyFix={vi.fn()}
        suggestions={[]}
        statuses={{}}
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText(/<img src=x onerror=alert\(1\)>/)).toBeInTheDocument();
    expect(screen.getByText(/\*\*unbalanced/)).toBeInTheDocument();
  });

  it.each([
    ["off", "AI review off"],
    ["loading", "AI reviewing…"],
    ["done", "AI reviewed"],
    ["error", "AI review failed"],
  ] as const)("AI chip for %s (FEEDBACK-011)", (status, label) => {
    renderPanel(makeReport({ ai: { status } }));
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it("explains an AI failure without hiding the report", () => {
    renderPanel(makeReport({ ai: { status: "error", message: "rate limited" } }));
    expect(screen.getByText("AI review unavailable: rate limited")).toBeInTheDocument();
    expect(screen.getByText("Pass")).toBeInTheDocument();
  });
});

describe("FeedbackPanel suggested fix", () => {
  const fixReport = () =>
    failing({ submittedCode: "const a = 1;", fix: { code: "const a = 2;", source: "quickfix", reasons: ["Change a"], score: { passed: 2, total: 2, verdict: "pass" } } });

  it("applies the fix and tracks it (FEEDBACK-009)", async () => {
    const { onApplyFix } = renderPanel(fixReport());
    expect(screen.getByText(/Automatic quick fix/)).toBeInTheDocument();
    expect(screen.getByText(/this fix passes 2\/2 checks/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Apply fix" }));
    expect(onApplyFix).toHaveBeenCalledExactlyOnceWith("const a = 2;");
    expect(trackEvent).toHaveBeenCalledWith("apply_fix", { exercise_id: "ex", source: "quickfix" });
  });

  it("disables the button once the fix is in the editor (FEEDBACK-009)", () => {
    renderPanel(fixReport(), { currentCode: "const a = 2;" });
    const button = screen.getByRole("button", { name: "Fix applied" });
    expect(button).toBeDisabled();
  });

  it("is stale and disabled when the code changed (FEEDBACK-008)", () => {
    renderPanel(fixReport(), { currentCode: "const a = 99;" });
    expect(screen.getByText(/Your code changed since this review/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply fix" })).toBeDisabled();
  });

  it.each([
    [makeReport({ verdict: "pass" }), "Nothing to fix."],
    [failing(), /No automatic fix/],
    [failing({ ai: { status: "loading" } }), /preparing a minimal fix/],
  ])("explains a missing fix (FEEDBACK-010)", (report, text) => {
    renderPanel(report);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it("labels AI fixes", () => {
    renderPanel(failing({ fix: { code: "x", source: "ai", reasons: [] } }));
    expect(screen.getByText(/Suggested by the AI reviewer/)).toBeInTheDocument();
  });
});

describe("SuggestedNext", () => {
  const base = { statuses: {}, currentTopic: "state" as const, fromExerciseId: "ex" };

  it("renders nothing when empty (SUGGEST-001)", () => {
    const { container } = render(<SuggestedNext {...base} suggestions={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders a link per suggestion (SUGGEST-002)", () => {
    render(<SuggestedNext {...base} suggestions={[makeFollowing("a"), makeFollowing("b"), makeFollowing("c")]} />);
    const links = within(screen.getByRole("list")).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual(["/exercise/a", "/exercise/b", "/exercise/c"]);
  });

  it("shows the topic only for a different topic (SUGGEST-003)", () => {
    render(
      <SuggestedNext
        {...base}
        suggestions={[makeFollowing("a"), makeFollowing("b", { topic: "effects", topicTitle: "Effects & Lifecycle" })]}
      />,
    );
    expect(screen.getByText("Effects & Lifecycle")).toBeInTheDocument();
    expect(screen.queryByText("State")).not.toBeInTheDocument();
  });

  it("shows the status pill, defaulting to not started (SUGGEST-004)", () => {
    render(<SuggestedNext {...base} suggestions={[makeFollowing("a"), makeFollowing("b")]} statuses={{ b: "solved" }} />);
    expect(screen.getByText("Not started")).toBeInTheDocument();
    expect(screen.getByText("Solved")).toBeInTheDocument();
  });

  it("tracks clicks (SUGGEST-005)", async () => {
    render(<SuggestedNext {...base} suggestions={[makeFollowing("a")]} />);
    await userEvent.click(screen.getByRole("link", { name: /Title a/ }));
    expect(trackEvent).toHaveBeenCalledWith("exercise_select", {
      exercise_id: "a",
      topic: "state",
      difficulty: "Easy",
      from_exercise_id: "ex",
    });
  });

  it.each(["panel", "inline"] as const)("keeps its label in the %s variant (SUGGEST-006)", (variant) => {
    render(<SuggestedNext {...base} suggestions={[makeFollowing("a")]} variant={variant} />);
    expect(screen.getByRole("region", { name: "Suggested next exercises" })).toBeInTheDocument();
  });

  it("minimizes the panel and remembers that choice", async () => {
    const suggestions = [makeFollowing("a"), makeFollowing("b")];
    const { unmount } = render(<SuggestedNext {...base} suggestions={suggestions} />);
    const toggle = screen.getByRole("button", { name: "Try next" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("list")).toBeInTheDocument();

    await userEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Try next" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByText("2")).toBeInTheDocument();

    unmount();
    render(<SuggestedNext {...base} suggestions={suggestions} />);
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try next" }));
    expect(screen.getByRole("list")).toBeInTheDocument();
  });

  it("leaves the inline list expanded", () => {
    render(<SuggestedNext {...base} suggestions={[makeFollowing("a")]} variant="inline" />);
    expect(screen.queryByRole("button", { name: "Try next" })).not.toBeInTheDocument();
    expect(screen.getByRole("list")).toBeInTheDocument();
  });

  // Regression for BUG-01: the topic label is relative to the exercise being solved.
  it("FeedbackPanel labels every suggestion from another topic (BUG-01)", () => {
    renderPanel(makeReport(), {
      currentTopic: "state",
      suggestions: [
        makeFollowing("a", { topic: "effects", topicTitle: "Effects & Lifecycle" }),
        makeFollowing("b", { topic: "state", topicTitle: "State" }),
      ],
    });
    expect(screen.getByText("Effects & Lifecycle")).toBeInTheDocument();
    expect(screen.queryByText("State")).not.toBeInTheDocument();
  });
});
