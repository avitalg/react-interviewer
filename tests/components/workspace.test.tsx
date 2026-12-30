import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Workspace } from "@/components/workspace/Workspace";
import { trackEvent } from "@/lib/analytics";
import { AUTH_INTENT_KEY } from "@/lib/auth-events";
import { loadProgress, recordSubmission } from "@/lib/progress";
import { makeEvaluation, makeExercise, makeFollowing } from "./helpers/factories";

// CodeMirror needs layout APIs jsdom lacks; a textarea is enough to drive the workspace.
vi.mock("@/components/workspace/CodeEditor", () => ({
  CodeEditor: ({ value, onChange, readOnly, ariaLabel = "Code editor" }: { value: string; onChange?: (v: string) => void; readOnly?: boolean; ariaLabel?: string }) => (
    <textarea aria-label={ariaLabel} value={value} readOnly={readOnly} onChange={(e) => onChange?.(e.target.value)} />
  ),
}));
vi.mock("@/components/workspace/useLivePreview", () => ({
  useLivePreview: () => ({ frames: [], visibleId: null, error: null, status: "ready", registerFrame: () => {} }),
}));

const evaluateCode = vi.fn();
vi.mock("@/lib/compile", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/compile")>()),
  loadBabel: async () => ({}),
}));
vi.mock("@/lib/review/evaluate", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/review/evaluate")>()),
  evaluateCode: (...args: unknown[]) => evaluateCode(...args),
}));

const clerk = vi.hoisted(() => ({
  auth: { isLoaded: true, userId: "user_1" as string | null },
}));
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => clerk.auth,
}));

const exercise = makeExercise({ starterCode: "// starter\n" });
const following = [makeFollowing("next-1", { title: "Todo list" }), makeFollowing("next-2", { title: "Undo redo" })];

function mockFetch() {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- `init` widens the mock signature for per-test overrides
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit): Promise<{ ok: boolean; json: () => Promise<unknown> }> => {
    if (url === "/api/review") return { ok: true, json: async () => ({ enabled: false }) };
    if (url.startsWith("/api/solution/")) return { ok: true, json: async () => ({ solution: "// solution\n", explanation: "Because." }) };
    throw new Error(`unexpected fetch ${url}`);
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const setup = (props: Partial<Parameters<typeof Workspace>[0]> = {}) =>
  render(<Workspace exercise={exercise} followingExercises={following} {...props} />);

const editor = () => screen.getByRole("textbox", { name: "Code editor" }) as HTMLTextAreaElement;
const type = (value: string) => fireEvent.change(editor(), { target: { value } });
const stored = () => localStorage.getItem("rip:code:ex");

function narrow() {
  vi.stubGlobal("matchMedia", vi.fn((query: string) => ({ matches: false, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
}

beforeEach(() => {
  mockFetch();
  evaluateCode.mockReset().mockResolvedValue(makeEvaluation("pass"));
  clerk.auth = { isLoaded: true, userId: "user_1" };
  sessionStorage.clear();
  narrow(); // the stacked layout avoids react-resizable-panels' ResizeObserver needs
});

describe("rendering and restore", () => {
  it("shows the starter state (WORKSPACE-001)", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1, name: "Counter" })).toBeInTheDocument();
    expect(editor()).toHaveValue("// starter\n");
    expect(screen.getByText("starter code")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset to starter code" })).toBeDisabled();
    expect(screen.getByRole("tab", { name: "Preview" })).toHaveAttribute("aria-selected", "true");
    expect(trackEvent).toHaveBeenCalledWith("exercise_open", { exercise_id: "ex", topic: "state", difficulty: "Easy" });
  });

  it("restores a saved draft (WORKSPACE-002)", () => {
    localStorage.setItem("rip:code:ex", "// draft");
    setup();
    expect(editor()).toHaveValue("// draft");
    expect(screen.getByText("saved locally")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset to starter code" })).toBeEnabled();
    expect(screen.getAllByText("In progress").length).toBeGreaterThan(0);
  });

  it("switches exercises without leaking the old draft (WORKSPACE-023)", () => {
    const { rerender } = setup();
    type("// mine");
    const other = makeExercise({ id: "other", title: "Other", starterCode: "// other\n" });
    rerender(<Workspace key="other" exercise={other} followingExercises={[]} />);
    expect(editor()).toHaveValue("// other\n");
    expect(stored()).toBe("// mine");
  });
});

describe("autosave", () => {
  beforeEach(() => vi.useFakeTimers());

  it("saves 500ms after typing stops (WORKSPACE-003)", () => {
    setup();
    type("// a");
    act(() => void vi.advanceTimersByTime(499));
    expect(stored()).toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    expect(stored()).toBe("// a");
  });

  it("restarts the debounce on each keystroke", () => {
    setup();
    type("// a");
    act(() => void vi.advanceTimersByTime(400));
    type("// ab");
    act(() => void vi.advanceTimersByTime(400));
    expect(stored()).toBeNull();
    act(() => void vi.advanceTimersByTime(100));
    expect(stored()).toBe("// ab");
  });

  it("clears the draft when the starter code is typed back (WORKSPACE-004)", () => {
    setup();
    type("// a");
    act(() => void vi.advanceTimersByTime(500));
    type("// starter\n");
    act(() => void vi.advanceTimersByTime(500));
    expect(stored()).toBeNull();
  });

  it.each([
    ["ctrl+s", { ctrlKey: true }],
    ["cmd+s", { metaKey: true }],
  ])("saves immediately on %s and flashes Saved (WORKSPACE-005)", (_label, mods) => {
    setup();
    type("// a");
    const event = new KeyboardEvent("keydown", { key: "s", bubbles: true, cancelable: true, ...mods });
    act(() => void window.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    expect(stored()).toBe("// a");
    expect(screen.getByText("Saved")).toBeInTheDocument();
    act(() => void vi.advanceTimersByTime(1200));
    expect(screen.queryByText("Saved")).not.toBeInTheDocument();
    expect(screen.getByText("saved locally")).toBeInTheDocument();
  });

  it.each([
    ["ctrl+shift+s", { ctrlKey: true, shiftKey: true }],
    ["ctrl+alt+s", { ctrlKey: true, altKey: true }],
    ["plain s", {}],
  ])("ignores %s (WORKSPACE-006)", (_label, mods) => {
    setup();
    type("// a");
    const event = new KeyboardEvent("keydown", { key: "s", bubbles: true, cancelable: true, ...mods });
    act(() => void window.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(false);
    expect(stored()).toBeNull();
  });

  it("flushes on pagehide (WORKSPACE-007)", () => {
    setup();
    type("// a");
    act(() => void window.dispatchEvent(new Event("pagehide")));
    expect(stored()).toBe("// a");
  });

  it("flushes on unmount (WORKSPACE-007)", () => {
    const { unmount } = setup();
    type("// a");
    unmount();
    expect(stored()).toBe("// a");
  });

  it("does not write a draft back after it was moved out of storage", () => {
    const { unmount } = setup();
    type("// a");
    act(() => void vi.advanceTimersByTime(500));
    localStorage.clear(); // what signing out does to the draft
    act(() => void window.dispatchEvent(new Event("pagehide")));
    unmount();
    expect(stored()).toBeNull();
  });

  it("survives unavailable storage (WORKSPACE-025)", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); }, removeItem: () => { throw new Error("x"); } });
    setup();
    type("// a");
    expect(() => act(() => void vi.advanceTimersByTime(500))).not.toThrow();
    expect(editor()).toHaveValue("// a");
  });
});

describe("reset", () => {
  const openDialog = async () => {
    type("// mine");
    await userEvent.click(screen.getByRole("button", { name: "Reset to starter code" }));
    return screen.getByRole("dialog", { name: "Reset to starter code?" });
  };

  it("restores the starter code on confirm (WORKSPACE-008)", async () => {
    setup();
    const dialog = await openDialog();
    await userEvent.click(within(dialog).getByRole("button", { name: "Reset" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(editor()).toHaveValue("// starter\n"));
    expect(trackEvent).toHaveBeenCalledWith("reset_code", { exercise_id: "ex" });
  });

  it.each([
    ["Cancel", () => userEvent.click(screen.getByRole("button", { name: "Cancel" }))],
    ["Escape", () => userEvent.keyboard("{Escape}")],
  ])("keeps the code on %s (WORKSPACE-009)", async (_label, act_) => {
    setup();
    await openDialog();
    await act_();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(editor()).toHaveValue("// mine");
    expect(trackEvent).not.toHaveBeenCalledWith("reset_code", expect.anything());
  });
});

describe("submit and tabs", () => {
  it("submits, switches to Feedback and records progress (WORKSPACE-010)", async () => {
    setup();
    type("// mine");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByRole("tab", { name: /Feedback/ })).toHaveAttribute("aria-selected", "true");
    expect(trackEvent).toHaveBeenCalledWith("submit", { exercise_id: "ex" });
    expect(await screen.findByText("All requirements are met.", { exact: false })).toBeInTheDocument();
    expect(evaluateCode).toHaveBeenCalledTimes(1);
    expect(evaluateCode.mock.calls[0][2]).toBe("// mine");
    expect(loadProgress("ex")).toMatchObject({ solved: true, submissions: 1 });
    expect(screen.getByRole("tab", { name: /Feedback/ })).toHaveTextContent("Pass");
  });

  it("disables Submit while checking, so a double click runs one check (WORKSPACE-011, 012)", async () => {
    let resolve!: (v: unknown) => void;
    evaluateCode.mockReturnValue(new Promise((r) => (resolve = r)));
    setup();
    const submit = screen.getByRole("button", { name: "Submit" });
    await userEvent.dblClick(submit);
    expect(screen.getByRole("button", { name: "Checking…" })).toBeDisabled();
    expect(evaluateCode).toHaveBeenCalledTimes(1);
    await act(async () => resolve(makeEvaluation("pass")));
    expect(await screen.findByRole("button", { name: "Submit" })).toBeEnabled();
  });

  it("gives keyboard focus back to Submit after the check (it is disabled meanwhile)", async () => {
    let resolve!: (v: unknown) => void;
    evaluateCode.mockReturnValue(new Promise((r) => (resolve = r)));
    setup();
    screen.getByRole("button", { name: "Submit" }).focus();
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Checking…" })).toBeDisabled();
    // Browsers drop focus from a button that becomes disabled; jsdom keeps it, so do the same by hand.
    document.body.tabIndex = -1;
    document.body.focus();
    expect(document.activeElement).toBe(document.body);
    await act(async () => resolve(makeEvaluation("pass")));
    expect(await screen.findByRole("button", { name: "Submit" })).toHaveFocus();
  });

  it("does not steal focus back if the user moved on while checking", async () => {
    let resolve!: (v: unknown) => void;
    evaluateCode.mockReturnValue(new Promise((r) => (resolve = r)));
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    editor().focus();
    await act(async () => resolve(makeEvaluation("pass")));
    expect(await screen.findByRole("button", { name: "Submit" })).toBeEnabled();
    expect(editor()).toHaveFocus();
  });

  it("shows a check failure instead of the panel (WORKSPACE-013)", async () => {
    evaluateCode.mockRejectedValue(new Error("runner down"));
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByText("Couldn't run the checks: runner down")).toBeInTheDocument();
  });

  it("marks requirements from the report (WORKSPACE-019)", async () => {
    setup();
    expect(screen.getByLabelText("Not checked yet")).toBeInTheDocument();
    evaluateCode.mockResolvedValue(makeEvaluation("not-yet"));
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByLabelText("Not met")).toBeInTheDocument();
  });

  it("invites a logged-out visitor to save progress after submit", async () => {
    clerk.auth = { isLoaded: true, userId: null };
    setup();
    expect(screen.queryByRole("dialog", { name: "Save your progress" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    const dialog = await screen.findByRole("dialog", { name: "Save your progress" });
    expect(dialog).toHaveTextContent("Sign up to keep solved exercises on your account.");
    expect(dialog).not.toHaveTextContent("The code you type stays in this browser.");
    expect(screen.getByRole("link", { name: "Sign up for free" })).toHaveAttribute(
      "href",
      "/sign-up?redirect_url=%2Fexercise%2Fex",
    );
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("link", { name: "Sign up for free" }));
    expect(JSON.parse(sessionStorage.getItem(AUTH_INTENT_KEY)!)).toEqual({
      kind: "sign_up",
      source: "submit_prompt",
      exerciseId: "ex",
    });
  });

  it("lets a logged-out visitor dismiss the save-progress invite", async () => {
    clerk.auth = { isLoaded: true, userId: null };
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await screen.findByRole("dialog", { name: "Save your progress" });
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog", { name: "Save your progress" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit" })).toHaveFocus();
  });

  it("does not invite when the checks could not run", async () => {
    clerk.auth = { isLoaded: true, userId: null };
    evaluateCode.mockRejectedValue(new Error("runner down"));
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByText("runner down", { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Save your progress" })).not.toBeInTheDocument();
  });

  it("does not invite a signed-in user to save progress after submit", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByText("All requirements are met.", { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Save your progress" })).not.toBeInTheDocument();
  });

  it("waits for Clerk before inviting a logged-out visitor", async () => {
    clerk.auth = { isLoaded: false, userId: null };
    const { rerender } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByText("All requirements are met.", { exact: false })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Save your progress" })).not.toBeInTheDocument();
    clerk.auth = { isLoaded: true, userId: null };
    rerender(<Workspace exercise={exercise} followingExercises={following} />);
    expect(await screen.findByRole("dialog", { name: "Save your progress" })).toBeInTheDocument();
  });

  it("shows the verdict badge for a partial result (WORKSPACE-016)", async () => {
    evaluateCode.mockResolvedValue(makeEvaluation("partial"));
    setup();
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: /Feedback/ })).toHaveTextContent("Partially correct"));
  });

  it("keeps the solution locked until a submission (WORKSPACE-015)", async () => {
    setup();
    expect(screen.getByRole("tab", { name: /Solution/ })).toHaveTextContent("locked");
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await waitFor(() => expect(screen.getByRole("tab", { name: /Solution/ })).not.toHaveTextContent("locked"));
  });

  it("unlocks the solution from stored progress", () => {
    recordSubmission("ex", "not-yet");
    setup();
    expect(screen.getByRole("tab", { name: /Solution/ })).not.toHaveTextContent("locked");
  });

  it("tracks show_solution only when entering the tab (WORKSPACE-014)", async () => {
    recordSubmission("ex", "not-yet");
    setup();
    const tab = screen.getByRole("tab", { name: /Solution/ });
    await userEvent.click(tab);
    await userEvent.click(tab);
    expect(trackEvent).toHaveBeenCalledTimes(1 + 1); // exercise_open + one show_solution
    expect(trackEvent).toHaveBeenCalledWith("show_solution", { exercise_id: "ex" });
    expect(await screen.findByText("Because.")).toBeInTheDocument();
  });

  it("applies a suggested fix to the editor and marks it applied", async () => {
    evaluateCode.mockResolvedValue(makeEvaluation("not-yet"));
    const fetchMock = mockFetch();
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) =>
      url === "/api/review" && init?.method !== "POST"
        ? { ok: true, json: async () => ({ enabled: true }) }
        : { ok: true, json: async () => ({ good: [], issues: [], bestPractices: [], edits: [{ startLine: 1, endLine: 1, replacement: "// fixed", reason: "Fix" }] }) },
    );
    vi.resetModules();
    const { Workspace: Fresh } = await import("@/components/workspace/Workspace");
    render(<Fresh exercise={exercise} followingExercises={[]} />);
    await userEvent.click(screen.getByRole("button", { name: "Submit" }));
    await userEvent.click(await screen.findByRole("button", { name: "Apply fix" }));
    expect(editor()).toHaveValue("// fixed\n");
    expect(trackEvent).toHaveBeenCalledWith("apply_fix", { exercise_id: "ex", source: "ai" });
    expect(await screen.findByRole("button", { name: "Fix applied" })).toBeDisabled();
  });
});

describe("navigation and chrome", () => {
  it("links to the next unsolved exercise (WORKSPACE-017)", async () => {
    recordSubmission("next-1", "pass");
    setup();
    const link = screen.getByRole("link", { name: /Next exercise/ });
    expect(link).toHaveAttribute("href", "/exercise/next-2");
    expect(link).toHaveAttribute("title", "Undo redo");
    await userEvent.click(link);
    expect(trackEvent).toHaveBeenCalledWith("exercise_select", expect.objectContaining({ exercise_id: "next-2", from_exercise_id: "ex" }));
  });

  it("hides next-exercise UI when there are no following exercises (WORKSPACE-018)", () => {
    setup({ followingExercises: [] });
    expect(screen.queryByRole("link", { name: /Next exercise/ })).not.toBeInTheDocument();
    expect(screen.queryByText("Try next")).not.toBeInTheDocument();
  });

  it("links back to all exercises and the topic", () => {
    setup();
    expect(screen.getByRole("link", { name: /All exercises/ })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: "State (useState)" })).toHaveAttribute("href", "/#state");
  });

  it.each([
    [true, "AI review on"],
    [false, "AI review off"],
  ])("shows the AI status chip when enabled=%s (WORKSPACE-020)", async (enabled, label) => {
    vi.resetModules();
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ enabled }) })));
    const { Workspace: Fresh } = await import("@/components/workspace/Workspace");
    render(<Fresh exercise={exercise} followingExercises={[]} />);
    expect(await screen.findByText(label)).toBeInTheDocument();
  });
});

describe("layout", () => {
  it("stacks editor and output on narrow screens (WORKSPACE-021)", () => {
    setup();
    expect(screen.queryByRole("separator", { name: "Resize editor and output" })).not.toBeInTheDocument();
    expect(editor()).toBeInTheDocument();
    expect(screen.getAllByRole("tabpanel", { hidden: true })).toHaveLength(3);
  });

  it("uses resizable panels on wide screens (WORKSPACE-021)", () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    vi.stubGlobal("matchMedia", vi.fn((query: string) => ({ matches: true, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
    setup();
    expect(screen.getByRole("separator", { name: "Resize task and editor" })).toBeInTheDocument();
    expect(screen.getByRole("separator", { name: "Resize editor and output" })).toBeInTheDocument();
    expect(editor()).toBeInTheDocument();
  });

  it("keeps the draft when crossing the breakpoint (WORKSPACE-022)", () => {
    vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
    let matches = false;
    const listeners = new Set<() => void>();
    vi.stubGlobal("matchMedia", vi.fn(() => ({
      get matches() { return matches; },
      addEventListener: (_: string, cb: () => void) => void listeners.add(cb),
      removeEventListener: (_: string, cb: () => void) => void listeners.delete(cb),
    })));
    setup();
    type("// mine");
    matches = true;
    act(() => listeners.forEach((cb) => cb()));
    expect(screen.getByRole("separator", { name: "Resize editor and output" })).toBeInTheDocument();
    expect(screen.getByRole("separator", { name: "Resize task and editor" })).toBeInTheDocument();
    expect(editor()).toHaveValue("// mine");
  });
});
