import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadProgress } from "@/lib/progress";
import { trackEvent } from "@/lib/analytics";
import { useReview } from "@/components/workspace/useReview";
import { makeEvaluation, makeExercise } from "./helpers/factories";

const evaluateCode = vi.fn();
const loadBabel = vi.fn();

vi.mock("@/lib/compile", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/compile")>()),
  loadBabel: () => loadBabel(),
}));
vi.mock("@/lib/review/evaluate", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/review/evaluate")>()),
  evaluateCode: (...args: unknown[]) => evaluateCode(...args),
}));

const exercise = makeExercise();
const deferred = <T,>() => {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
};
const aiOk = (body: object = {}) =>
  Promise.resolve({ ok: true, json: () => Promise.resolve({ good: [], issues: [], bestPractices: [], edits: [], ...body }) });

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  loadBabel.mockReset().mockResolvedValue({});
  evaluateCode.mockReset().mockResolvedValue(makeEvaluation("pass"));
  fetchMock = vi.fn(() => aiOk());
  vi.stubGlobal("fetch", fetchMock);
});

const render = (ai = false) => renderHook(() => useReview(exercise, ai));

describe("useReview", () => {
  it("records a passing submission with AI off (REVIEW-001)", async () => {
    const { result } = render();
    await act(() => result.current.submit("code"));
    expect(result.current.report).toMatchObject({ verdict: "pass", ai: { status: "off" }, submittedCode: "code" });
    expect(result.current.checking).toBe(false);
    expect(loadProgress("ex")).toMatchObject({ solved: true, submissions: 1, lastVerdict: "pass" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(trackEvent).toHaveBeenCalledWith("submission_result", expect.objectContaining({ verdict: "pass", passed: 1, total: 1, submissions: 1, first_solve: true }));
  });

  it("sets checking while a submission is running", async () => {
    const d = deferred<ReturnType<typeof makeEvaluation>>();
    evaluateCode.mockReturnValue(d.promise);
    const { result } = render();
    let done!: Promise<void>;
    act(() => void (done = result.current.submit("code")));
    await waitFor(() => expect(result.current.checking).toBe(true));
    await act(async () => {
      d.resolve(makeEvaluation("pass"));
      await done;
    });
    expect(result.current.checking).toBe(false);
  });

  it("counts a fail then a pass, and first_solve only once (REVIEW-002)", async () => {
    const { result } = render();
    evaluateCode.mockResolvedValue(makeEvaluation("not-yet"));
    await act(() => result.current.submit("a"));
    evaluateCode.mockResolvedValue(makeEvaluation("pass"));
    await act(() => result.current.submit("b"));
    await act(() => result.current.submit("b"));
    expect(loadProgress("ex")).toMatchObject({ solved: true, submissions: 3, lastVerdict: "pass" });
    const results = vi.mocked(trackEvent).mock.calls.filter(([n]) => n === "submission_result").map(([, p]) => p?.first_solve);
    expect(results).toEqual([false, true, false]);
  });

  it("keeps solved after a later failure (REVIEW-003)", async () => {
    const { result } = render();
    await act(() => result.current.submit("a"));
    evaluateCode.mockResolvedValue(makeEvaluation("not-yet"));
    await act(() => result.current.submit("b"));
    expect(loadProgress("ex")).toMatchObject({ solved: true, submissions: 2, lastVerdict: "not-yet" });
    expect(result.current.report?.verdict).toBe("not-yet");
  });

  it("reports an evaluator failure without recording progress (REVIEW-005)", async () => {
    evaluateCode.mockRejectedValue(new Error("runner exploded"));
    const { result } = render();
    await act(() => result.current.submit("code"));
    expect(result.current.error).toBe("runner exploded");
    expect(result.current.checking).toBe(false);
    expect(result.current.report).toBeNull();
    expect(loadProgress("ex").submissions).toBe(0);
    expect(trackEvent).toHaveBeenCalledWith("submission_error", { exercise_id: "ex" });
  });

  it("reports a Babel load failure", async () => {
    loadBabel.mockRejectedValue("network down");
    const { result } = render();
    await act(() => result.current.submit("code"));
    expect(result.current.error).toBe("network down");
  });

  it("clears the previous error on the next submit", async () => {
    evaluateCode.mockRejectedValueOnce(new Error("boom"));
    const { result } = render();
    await act(() => result.current.submit("a"));
    expect(result.current.error).toBe("boom");
    await act(() => result.current.submit("b"));
    expect(result.current.error).toBeNull();
  });

  it("discards an older submission that finishes after a newer one (REVIEW-006)", async () => {
    const slow = deferred<ReturnType<typeof makeEvaluation>>();
    evaluateCode.mockReturnValueOnce(slow.promise).mockResolvedValueOnce(makeEvaluation("pass"));
    const { result } = render();
    let first!: Promise<void>;
    act(() => void (first = result.current.submit("slow")));
    await act(() => result.current.submit("fast"));
    expect(result.current.report?.submittedCode).toBe("fast");
    await act(async () => {
      slow.resolve(makeEvaluation("not-yet"));
      await first;
    });
    expect(result.current.report?.submittedCode).toBe("fast");
    expect(result.current.report?.verdict).toBe("pass");
    expect(loadProgress("ex").submissions).toBe(1);
  });

  describe("with AI enabled", () => {
    it("shows loading, then merges the AI review and keeps the verdict (REVIEW-007)", async () => {
      const d = deferred<unknown>();
      fetchMock.mockReturnValue(d.promise);
      evaluateCode.mockResolvedValue(makeEvaluation("partial"));
      const { result } = render(true);
      let done!: Promise<void>;
      act(() => void (done = result.current.submit("code")));
      await waitFor(() => expect(result.current.report?.ai.status).toBe("loading"));
      await act(async () => {
        d.resolve(await aiOk({ good: ["Nice names"], bestPractices: ["Use a key"] }));
        await done;
      });
      expect(result.current.report).toMatchObject({ verdict: "partial", good: ["Nice names"], aiNotes: ["Use a key"], ai: { status: "done" } });
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe("/api/review");
      expect(JSON.parse(init.body)).toMatchObject({ exerciseId: "ex", code: "code", verdict: "partial", checks: [{ requirementId: "r1", passed: false }] });
    });

    it("reports the recorded check without waiting for the AI review", async () => {
      fetchMock.mockReturnValue(new Promise(() => {}));
      const onRecorded = vi.fn();
      const { result } = render(true);
      act(() => void result.current.submit("code", onRecorded));
      await waitFor(() => expect(onRecorded).toHaveBeenCalledTimes(1));
      expect(loadProgress("ex").submissions).toBe(1);
      expect(result.current.report?.ai.status).toBe("loading");
    });

    it("uses the server's error message when the AI call fails (REVIEW-008)", async () => {
      fetchMock.mockResolvedValue({ ok: false, status: 429, json: () => Promise.resolve({ error: "Slow down" }) });
      const { result } = render(true);
      await act(() => result.current.submit("code"));
      expect(result.current.report?.ai).toEqual({ status: "error", message: "Slow down" });
      expect(result.current.report?.verdict).toBe("pass");
    });

    it("falls back to the status code for a non-JSON error (REVIEW-009)", async () => {
      fetchMock.mockResolvedValue({ ok: false, status: 502, json: () => Promise.reject(new Error("html")) });
      const { result } = render(true);
      await act(() => result.current.submit("code"));
      expect(result.current.report?.ai).toEqual({ status: "error", message: "The review service returned 502." });
    });

    it("handles a network failure (REVIEW-010)", async () => {
      fetchMock.mockRejectedValue(new Error("offline"));
      const { result } = render(true);
      await act(() => result.current.submit("code"));
      expect(result.current.report?.ai).toEqual({ status: "error", message: "offline" });
    });

    it("scores an AI fix by re-running the checks (REVIEW-011)", async () => {
      evaluateCode.mockResolvedValueOnce(makeEvaluation("partial")).mockResolvedValueOnce(makeEvaluation("pass"));
      fetchMock.mockReturnValue(aiOk({ edits: [{ startLine: 1, endLine: 1, replacement: "fixed", reason: "Fix it" }] }));
      const { result } = render(true);
      await act(() => result.current.submit("broken"));
      await waitFor(() => expect(result.current.report?.fix?.score).toBeDefined());
      expect(result.current.report?.fix).toMatchObject({ code: "fixed", source: "ai", reasons: ["Fix it"], score: { passed: 1, total: 1, verdict: "pass" } });
      expect(evaluateCode).toHaveBeenLastCalledWith(expect.anything(), exercise, "fixed", expect.any(Function));
    });

    it("skips the AI for code that does not compile", async () => {
      evaluateCode.mockResolvedValue({ ...makeEvaluation("not-yet"), compileError: { message: "Unexpected token", line: 1 } });
      const { result } = render(true);
      await act(() => result.current.submit("<"));
      expect(fetchMock).not.toHaveBeenCalled();
      expect(result.current.report).toMatchObject({ ai: { status: "off" }, compileError: { line: 1 } });
      expect(result.current.report?.issues[0].text).toBe("Syntax error on line 1: Unexpected token");
    });
  });
});
