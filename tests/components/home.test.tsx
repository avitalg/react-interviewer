import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HOME_TOPIC_PREVIEW_LIMIT } from "@/components/home/preview";
import { OverallProgress, ProgressBar, TopicExercises } from "@/components/home/TopicExercises";
import { ThemeToggle } from "@/components/ThemeToggle";
import { trackEvent } from "@/lib/analytics";
import { recordSubmission, saveCode } from "@/lib/progress";
import { THEME_STORAGE_KEY } from "@/lib/theme-script";

const clerk = vi.hoisted(() => ({ auth: { userId: null as string | null } }));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => clerk.auth }));

beforeEach(() => {
  clerk.auth = { userId: null };
});

const exercises = [
  { id: "a", topic: "state", title: "Counter", difficulty: "Easy" },
  { id: "b", topic: "state", title: "Todo list", difficulty: "Medium" },
  { id: "c", topic: "state", title: "Undo redo", difficulty: "Hard" },
] as const;

describe("TopicExercises (HOME)", () => {
  const renderTopic = () => render(<TopicExercises topicTitle="State" exercises={[...exercises]} />);

  it("starts at 0/N with every exercise not started (HOME-001)", () => {
    renderTopic();
    expect(screen.getByText("0/3")).toBeInTheDocument();
    expect(screen.getAllByText("Not started")).toHaveLength(3);
    const bar = screen.getByRole("progressbar", { name: "State progress" });
    expect(bar).toHaveAttribute("aria-valuenow", "0");
    expect(bar).toHaveAttribute("aria-valuemax", "3");
  });

  it("counts solved exercises and updates live (HOME-002)", () => {
    renderTopic();
    act(() => {
      recordSubmission("a", "pass");
      recordSubmission("b", "pass");
    });
    expect(screen.getByText("2/3")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "2");
    expect(screen.getAllByText("Solved")).toHaveLength(2);
  });

  it("shows in-progress for drafts (HOME-003)", () => {
    renderTopic();
    act(() => saveCode("c", "draft", "starter"));
    expect(screen.getByText("In progress")).toBeInTheDocument();
  });

  it("survives corrupt stored progress (HOME-004)", () => {
    localStorage.setItem("rip:progress:a", "{nope");
    renderTopic();
    expect(screen.getByText("0/3")).toBeInTheDocument();
  });

  it("marks a Hard exercise as needing an account", () => {
    renderTopic();
    const hard = screen.getByRole("link", { name: /Undo redo/ });
    expect(hard).toHaveAccessibleName(/Sign in for free to open this Hard exercise/);
    expect(screen.getByRole("link", { name: /Counter/ })).not.toHaveAccessibleName(/Sign in for free to open this Hard exercise/);
  });

  it("shows no account mark while the account gate is off", () => {
    vi.stubEnv("NEXT_PUBLIC_HARD_REQUIRES_ACCOUNT", "");
    renderTopic();
    expect(screen.queryByText(/Sign in for free/)).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it("drops the account mark once signed in", () => {
    clerk.auth = { userId: "user_1" };
    renderTopic();
    expect(screen.queryByText(/Sign in for free/)).not.toBeInTheDocument();
  });

  it("links to each exercise and tracks the click (HOME-007)", async () => {
    renderTopic();
    const link = screen.getByRole("link", { name: /Todo list/ });
    expect(link).toHaveAttribute("href", "/exercise/b");
    await userEvent.click(link);
    expect(trackEvent).toHaveBeenCalledWith("exercise_select", { exercise_id: "b", topic: "state", difficulty: "Medium" });
  });

  it("shows at most five exercises and a link to the full topic list", () => {
    const many = [
      ...exercises,
      { id: "d", topic: "state", title: "Fourth", difficulty: "Easy" },
      { id: "e", topic: "state", title: "Fifth", difficulty: "Medium" },
      { id: "f", topic: "state", title: "Sixth", difficulty: "Hard" },
    ] as const;
    render(
      <TopicExercises
        topicTitle="State"
        exercises={[...many]}
        previewLimit={HOME_TOPIC_PREVIEW_LIMIT}
        allHref="/topics/state"
      />,
    );
    expect(screen.getByText("0/6")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Fifth/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Sixth/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All exercises" })).toHaveAttribute("href", "/topics/state");
  });

  it("hides the full-list link when a topic has fewer than five exercises", () => {
    render(
      <TopicExercises
        topicTitle="State"
        exercises={[...exercises]}
        previewLimit={HOME_TOPIC_PREVIEW_LIMIT}
        allHref="/topics/state"
      />,
    );
    expect(screen.getByRole("link", { name: /Todo list/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "All exercises" })).not.toBeInTheDocument();
  });

  it("hides the full-list link when all five exercises are already shown", () => {
    const five = [
      ...exercises,
      { id: "d", topic: "state", title: "Fourth", difficulty: "Easy" },
      { id: "e", topic: "state", title: "Fifth", difficulty: "Medium" },
    ] as const;
    render(
      <TopicExercises
        topicTitle="State"
        exercises={[...five]}
        previewLimit={HOME_TOPIC_PREVIEW_LIMIT}
        allHref="/topics/state"
      />,
    );
    expect(screen.queryByRole("link", { name: "All exercises" })).not.toBeInTheDocument();
  });

  it("handles an empty topic without NaN (HOME-005)", () => {
    const { container } = render(<ProgressBar solved={0} total={0} label="Empty" />);
    expect(container.querySelector("[style]")).toHaveStyle({ width: "0%" });
  });

  it("rounds the bar width", () => {
    const { container } = render(<ProgressBar solved={1} total={3} label="x" />);
    expect(container.querySelector("[style]")).toHaveStyle({ width: "33%" });
  });
});

describe("OverallProgress", () => {
  it("shows the default hint, then solved and in-progress counts (HOME-001, 003)", () => {
    render(<OverallProgress ids={["a", "b", "c"]} />);
    expect(screen.getByText("Progress is saved in this browser.")).toBeInTheDocument();
    expect(screen.getByText("/3 solved")).toBeInTheDocument();
    act(() => {
      recordSubmission("a", "pass");
      saveCode("b", "draft", "starter");
    });
    expect(screen.getByText("1 in progress")).toBeInTheDocument();
    const bar = screen.getByRole("progressbar", { name: "Overall progress" });
    expect(bar).toHaveAttribute("aria-valuenow", "1");
    expect(within(bar.parentElement!).getByText("1")).toBeInTheDocument();
  });
});

describe("ThemeToggle (THEME)", () => {
  it("starts dark and offers the light theme (THEME-001)", () => {
    render(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Dark theme, switch to light" })).toBeInTheDocument();
  });

  it("toggles, persists and tracks (THEME-002)", async () => {
    render(<ThemeToggle />);
    await userEvent.click(screen.getByRole("button", { name: "Dark theme, switch to light" }));
    expect(document.documentElement).not.toHaveClass("dark");
    expect(document.documentElement.style.colorScheme).toBe("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(trackEvent).toHaveBeenCalledWith("theme_change", { theme: "light" });
    await userEvent.click(screen.getByRole("button", { name: "Light theme, switch to dark" }));
    expect(document.documentElement).toHaveClass("dark");
  });

  it("still switches when storage throws (THEME-004)", async () => {
    render(<ThemeToggle />);
    const spy = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error("blocked");
    };
    try {
      await userEvent.click(screen.getByRole("button", { name: "Dark theme, switch to light" }));
      expect(document.documentElement).not.toHaveClass("dark");
    } finally {
      Storage.prototype.setItem = spy;
    }
  });

  it("updates every toggle on the page (THEME-006)", async () => {
    render(
      <>
        <ThemeToggle />
        <ThemeToggle />
      </>,
    );
    await userEvent.click(screen.getAllByRole("button")[0]);
    expect(screen.getAllByRole("button", { name: "Light theme, switch to dark" })).toHaveLength(2);
  });
});
