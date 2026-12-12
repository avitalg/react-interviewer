import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Preview, PreviewStatusBadge } from "@/components/workspace/Preview";
import { PREVIEW_DEBOUNCE_MS, useLivePreview } from "@/components/workspace/useLivePreview";

const compile = vi.fn();
vi.mock("@/lib/compile", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/compile")>()),
  compile: (code: string) => compile(code),
}));

function Harness({ code, mockApi }: { code: string; mockApi?: string }) {
  const { frames, visibleId, error, status, registerFrame } = useLivePreview(code, mockApi);
  return (
    <>
      <PreviewStatusBadge status={status} />
      <Preview frames={frames} visibleId={visibleId} error={error} registerFrame={registerFrame} />
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  compile.mockReset().mockImplementation(async (code: string) => ({ ok: true, js: `js:${code}` }));
});

const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(PREVIEW_DEBOUNCE_MS); });
const frames = () => Array.from(document.querySelectorAll("iframe"));
const post = (frame: HTMLIFrameElement, data: unknown, origin = "null", source: MessageEventSource | null = frame.contentWindow) =>
  act(() => {
    window.dispatchEvent(new MessageEvent("message", { data, origin, source }));
  });

/** Boots the newest frame: it says "ready", we capture the run message. */
function boot(frame: HTMLIFrameElement) {
  const spy = vi.spyOn(frame.contentWindow!, "postMessage");
  post(frame, { type: "ready" });
  return spy.mock.calls[0]?.[0] as { type: string; runId: number; code: string; mockApi?: string } | undefined;
}
const renderDone = (frame: HTMLIFrameElement) => {
  const run = boot(frame)!;
  post(frame, { type: "rendered", runId: run.runId });
  return run;
};

describe("useLivePreview + Preview", () => {
  it("says Updating until the first render, then Up to date (PREVIEW-001)", async () => {
    render(<Harness code="a" />);
    expect(screen.getByRole("status")).toHaveTextContent("Updating…");
    await flush();
    expect(frames()).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent("Updating…");
    renderDone(frames()[0]);
    expect(screen.getByRole("status")).toHaveTextContent("Up to date");
  });

  it("compiles once, 2000 ms after the last change (PREVIEW-002)", async () => {
    const { rerender } = render(<Harness code="a" />);
    await flush();
    compile.mockClear();
    for (const c of ["b", "bc", "bcd"]) {
      rerender(<Harness code={c} />);
      await act(async () => { await vi.advanceTimersByTimeAsync(700); });
    }
    expect(compile).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("Updating…");
    await act(async () => { await vi.advanceTimersByTimeAsync(PREVIEW_DEBOUNCE_MS); });
    expect(compile).toHaveBeenCalledTimes(1);
    expect(compile).toHaveBeenCalledWith("bcd");
  });

  it("sends the compiled code and mockApi to the sandbox (PREVIEW-010)", async () => {
    render(<Harness code="a" mockApi="mock-src" />);
    await flush();
    const run = boot(frames()[0])!;
    expect(run).toMatchObject({ type: "run", code: "js:a", mockApi: "mock-src" });
  });

  it("gives the iframe locked-down attributes (PREVIEW-011)", async () => {
    render(<Harness code="a" />);
    await flush();
    const frame = screen.getByTitle("Live preview");
    expect(frame).toHaveAttribute("sandbox", "allow-scripts allow-modals");
    expect(frame.getAttribute("sandbox")).not.toContain("allow-same-origin");
    expect(frame).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(frame).toHaveAttribute("allow", "");
  });

  it("shows a syntax error overlay and recovers after the next good render (PREVIEW-003, 004)", async () => {
    const { rerender } = render(<Harness code="a" />);
    await flush();
    renderDone(frames()[0]);

    compile.mockResolvedValueOnce({ ok: false, error: { message: "Unexpected token", line: 3, column: 7, frame: "> 3 | <div" } });
    rerender(<Harness code="<div" />);
    await flush();
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Syntax error");
    expect(alert).toHaveTextContent("line 3, column 7");
    expect(alert).toHaveTextContent("Unexpected token");
    expect(alert).toHaveTextContent("> 3 | <div");
    expect(screen.getByRole("status")).toHaveTextContent("Error");

    rerender(<Harness code="<div/>" />);
    await flush();
    const newest = frames().at(-1)!;
    renderDone(newest);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Up to date");
  });

  it("keeps the last good frame visible behind a syntax error (PREVIEW-005)", async () => {
    const { rerender } = render(<Harness code="a" />);
    await flush();
    renderDone(frames()[0]);
    compile.mockResolvedValueOnce({ ok: false, error: { message: "bad" } });
    rerender(<Harness code="broken" />);
    await flush();
    expect(frames()).toHaveLength(1);
    expect(frames()[0]).not.toHaveClass("invisible");
  });

  it("keeps a newer syntax error when an older frame renders late (race under load)", async () => {
    const { rerender } = render(<Harness code="a" />);
    await flush();
    const slow = frames()[0];
    const run = boot(slow)!; // the first frame is still rendering...

    compile.mockResolvedValueOnce({ ok: false, error: { message: "Unexpected token", line: 2, column: 3 } });
    rerender(<Harness code="<div" />);
    await flush();
    expect(screen.getByRole("alert")).toHaveTextContent("Syntax error");

    post(slow, { type: "rendered", runId: run.runId }); // ...and finishes after the newer compile failed
    expect(screen.getByRole("alert")).toHaveTextContent("Syntax error");
    expect(screen.getByRole("alert")).toHaveTextContent("line 2");
    expect(screen.getByRole("status")).toHaveTextContent("Error");
  });

  it("shows the new frame hidden until it renders, then drops the old one", async () => {
    const { rerender } = render(<Harness code="a" />);
    await flush();
    const first = frames()[0];
    renderDone(first);
    rerender(<Harness code="b" />);
    await flush();
    expect(frames()).toHaveLength(2);
    const second = frames()[1];
    expect(second).toHaveClass("invisible");
    expect(first).not.toHaveClass("invisible");
    renderDone(second);
    expect(frames()).toEqual([second]);
  });

  it("shows a render error overlay and drops the failed frame (PREVIEW-006)", async () => {
    render(<Harness code="a" />);
    await flush();
    const frame = frames()[0];
    const run = boot(frame)!;
    post(frame, { type: "error", runId: run.runId, error: { name: "TypeError", message: "x is undefined", phase: "render" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Error while rendering");
    expect(screen.getByRole("alert")).toHaveTextContent("TypeError: x is undefined");
    expect(screen.getByRole("status")).toHaveTextContent("Error");
    expect(frames()).toHaveLength(0);
  });

  it("shows a module error with its own title", async () => {
    render(<Harness code="a" />);
    await flush();
    const run = boot(frames()[0])!;
    post(frames()[0], { type: "error", runId: run.runId, error: { name: "Error", message: "bad import", phase: "module" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Your code couldn't run");
    expect(screen.getByRole("alert")).toHaveTextContent("bad import");
  });

  it("shows a runtime error at the bottom while the badge stays Up to date (PREVIEW-007)", async () => {
    render(<Harness code="a" />);
    await flush();
    const frame = frames()[0];
    const run = renderDone(frame);
    post(frame, { type: "error", runId: run.runId, error: { name: "Error", message: "boom", phase: "runtime" } });
    expect(screen.getByRole("alert")).toHaveTextContent("Runtime error");
    expect(screen.getByRole("alert")).toHaveTextContent("boom");
    expect(screen.getByRole("status")).toHaveTextContent("Up to date");
    expect(frames()).toHaveLength(1);
  });

  it("clears a runtime error after the next successful render", async () => {
    const { rerender } = render(<Harness code="a" />);
    await flush();
    const run = renderDone(frames()[0]);
    post(frames()[0], { type: "error", runId: run.runId, error: { name: "Error", message: "boom", phase: "runtime" } });
    rerender(<Harness code="b" />);
    await flush();
    renderDone(frames().at(-1)!);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ignores messages from a foreign window or origin (PREVIEW-008)", async () => {
    render(<Harness code="a" />);
    await flush();
    const frame = frames()[0];
    const spy = vi.spyOn(frame.contentWindow!, "postMessage");
    post(frame, { type: "ready" }, "https://evil.example");
    post(frame, { type: "ready" }, "null", window);
    post(frame, { type: "ready" }, "null", null);
    expect(spy).not.toHaveBeenCalled();
    post(frame, { type: "error", runId: 1, error: { name: "Error", message: "spoof", phase: "render" } }, "https://evil.example");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Updating…");
  });

  it("ignores malformed sandbox messages", async () => {
    render(<Harness code="a" />);
    await flush();
    const frame = frames()[0];
    const spy = vi.spyOn(frame.contentWindow!, "postMessage");
    post(frame, { type: "nope" });
    post(frame, "ready");
    post(frame, null);
    expect(spy).not.toHaveBeenCalled();
  });

  it("ignores a delayed error from a replaced iframe (PREVIEW-009)", async () => {
    const { rerender } = render(<Harness code="a" />);
    await flush();
    const first = frames()[0];
    const firstRun = renderDone(first);
    rerender(<Harness code="b" />);
    await flush();
    const second = frames()[1];
    renderDone(second);
    // first is gone from the DOM; its error comes from a detached window, so it can't match any frame
    post(first, { type: "error", runId: firstRun.runId, error: { name: "Error", message: "late", phase: "runtime" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ignores a render of an outdated run id", async () => {
    render(<Harness code="a" />);
    await flush();
    const frame = frames()[0];
    const run = boot(frame)!;
    post(frame, { type: "rendered", runId: run.runId + 99 });
    expect(screen.getByRole("status")).toHaveTextContent("Updating…");
  });

  it("does not update after unmount and removes its listener (PREVIEW-012)", async () => {
    const remove = vi.spyOn(window, "removeEventListener");
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    let resolve!: (v: unknown) => void;
    compile.mockReturnValue(new Promise((r) => (resolve = r)));
    const { unmount } = render(<Harness code="a" />);
    await flush();
    unmount();
    expect(remove).toHaveBeenCalledWith("message", expect.any(Function));
    await act(async () => resolve({ ok: true, js: "x" }));
    expect(errors).not.toHaveBeenCalled();
  });

  it("stays Updating forever if the sandbox never answers (PREVIEW-013 / BUG-05)", async () => {
    render(<Harness code="a" />);
    await flush();
    await act(async () => { await vi.advanceTimersByTimeAsync(5 * 60_000); });
    expect(screen.getByRole("status")).toHaveTextContent("Updating…");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});

describe("PreviewStatusBadge", () => {
  it.each([
    ["updating", "Updating…"],
    ["ready", "Up to date"],
    ["error", "Error"],
  ] as const)("renders %s", (status, label) => {
    render(<PreviewStatusBadge status={status} />);
    expect(screen.getByRole("status")).toHaveTextContent(label);
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
  });
});
