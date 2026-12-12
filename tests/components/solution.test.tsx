import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SolutionPanel } from "@/components/workspace/SolutionPanel";

// CodeMirror needs layout APIs jsdom lacks.
vi.mock("@/components/workspace/CodeEditor", () => ({
  CodeEditor: ({ value, ariaLabel }: { value: string; ariaLabel?: string }) => (
    <textarea aria-label={ariaLabel ?? "Code editor"} value={value} readOnly />
  ),
}));

const payload = { solution: "const a = 2;\n", explanation: "Use **state**." };
const ok = () => Promise.resolve({ ok: true, json: () => Promise.resolve(payload) });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn(ok);
  vi.stubGlobal("fetch", fetchMock);
});

const renderPanel = (props: Partial<Parameters<typeof SolutionPanel>[0]> = {}) =>
  render(<SolutionPanel exerciseId="ex" userCode="const a = 1;\n" unlocked active {...props} />);

describe("SolutionPanel", () => {
  it("is locked until the user submits, and does not fetch (SOLUTION-001)", () => {
    renderPanel({ unlocked: false });
    expect(screen.getByText(/at least once to unlock/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not fetch while the tab is hidden (SOLUTION-003)", () => {
    renderPanel({ active: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads and shows the explanation and read-only code (SOLUTION-002)", async () => {
    renderPanel({ exerciseId: "a b/c" });
    expect(screen.getByText("Loading solution…")).toBeInTheDocument();
    expect(await screen.findByText("How this solution works")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledExactlyOnceWith("/api/solution/a%20b%2Fc");
    expect(screen.getByText("state")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Reference solution" })).toHaveValue(payload.solution);
  });

  it("toggles a diff against the user's code (SOLUTION-004)", async () => {
    renderPanel();
    await userEvent.click(await screen.findByRole("button", { name: "Compare with my code" }));
    expect(screen.queryByRole("textbox", { name: "Reference solution" })).not.toBeInTheDocument();
    expect(screen.getByText(/Removed:/)).toBeInTheDocument();
    expect(screen.getByText(/Added:/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Show solution" }));
    expect(screen.getByRole("textbox", { name: "Reference solution" })).toBeInTheDocument();
  });

  it("shows an unchanged diff without crashing when the code already matches (SOLUTION-009)", async () => {
    renderPanel({ userCode: payload.solution });
    await userEvent.click(await screen.findByRole("button", { name: "Compare with my code" }));
    expect(screen.queryByText(/Added:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Removed:/)).not.toBeInTheDocument();
  });

  it("shows an HTTP error (SOLUTION-005)", async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 });
    renderPanel();
    expect(await screen.findByText("Couldn't load the solution: Request failed (500)")).toBeInTheDocument();
  });

  it("shows a network error (SOLUTION-006)", async () => {
    fetchMock.mockRejectedValue(new Error("offline"));
    renderPanel();
    expect(await screen.findByText("Couldn't load the solution: offline")).toBeInTheDocument();
  });

  it("ignores a response that arrives after unmount (SOLUTION-007)", async () => {
    let resolve!: (v: unknown) => void;
    fetchMock.mockReturnValue(new Promise((r) => (resolve = r)));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = renderPanel();
    unmount();
    resolve({ ok: true, json: () => Promise.resolve(payload) });
    await Promise.resolve();
    expect(error).not.toHaveBeenCalled();
  });

  // Documents BUG-09: the effect depends on `active`, so each activation refetches.
  it("refetches every time the tab is re-activated (BUG-09)", async () => {
    const { rerender } = renderPanel();
    await screen.findByText("How this solution works");
    rerender(<SolutionPanel exerciseId="ex" userCode="x" unlocked active={false} />);
    rerender(<SolutionPanel exerciseId="ex" userCode="x" unlocked active />);
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  });
});
