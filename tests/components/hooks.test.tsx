import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedValue, useMediaQuery } from "@/lib/hooks";
import { recordSubmission, saveCode, useProgress, useStatuses } from "@/lib/progress";

describe("useDebouncedValue (HOOKS-001, 002)", () => {
  beforeEach(() => vi.useFakeTimers());

  it("returns the initial value immediately", () => {
    const { result } = renderHook(() => useDebouncedValue("a", 100));
    expect(result.current).toBe("a");
  });

  it("only publishes the last value after the delay", () => {
    const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 100), { initialProps: { v: "a" } });
    rerender({ v: "b" });
    act(() => void vi.advanceTimersByTime(60));
    rerender({ v: "c" });
    act(() => void vi.advanceTimersByTime(60));
    expect(result.current).toBe("a");
    act(() => void vi.advanceTimersByTime(40));
    expect(result.current).toBe("c");
  });

  it("clears the pending timer on unmount", () => {
    const { rerender, unmount } = renderHook(({ v }) => useDebouncedValue(v, 100), { initialProps: { v: "a" } });
    rerender({ v: "b" });
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("useMediaQuery (HOOKS-003)", () => {
  function mockMatchMedia(initial: boolean) {
    let matches = initial;
    const listeners = new Set<() => void>();
    const removeEventListener = vi.fn((_: string, cb: () => void) => void listeners.delete(cb));
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        get matches() {
          return matches;
        },
        addEventListener: (_: string, cb: () => void) => void listeners.add(cb),
        removeEventListener,
      })),
    );
    return {
      set(next: boolean) {
        matches = next;
        listeners.forEach((cb) => cb());
      },
      listeners,
      removeEventListener,
    };
  }

  it("reflects the current match and updates on change", () => {
    const mq = mockMatchMedia(false);
    const { result } = renderHook(() => useMediaQuery("(min-width: 1024px)"));
    expect(result.current).toBe(false);
    act(() => mq.set(true));
    expect(result.current).toBe(true);
  });

  it("removes its listener on unmount", () => {
    const mq = mockMatchMedia(true);
    const { unmount } = renderHook(() => useMediaQuery("(min-width: 1024px)"));
    expect(mq.listeners.size).toBe(1);
    unmount();
    expect(mq.removeEventListener).toHaveBeenCalled();
    expect(mq.listeners.size).toBe(0);
  });
});

describe("useAiEnabled (HOOKS-004, 005, 006)", () => {
  // The hook caches one module-level promise, so load a fresh module per test.
  async function load(fetchImpl: () => Promise<unknown>) {
    vi.resetModules();
    const fetchMock = vi.fn(fetchImpl);
    vi.stubGlobal("fetch", fetchMock);
    const { useAiEnabled } = await import("@/lib/hooks");
    return { useAiEnabled, fetchMock };
  }
  const json = (body: unknown, ok = true) => Promise.resolve({ ok, json: () => Promise.resolve(body) });

  it("goes from null to true and shares one request between mounts", async () => {
    const { useAiEnabled, fetchMock } = await load(() => json({ enabled: true }));
    const a = renderHook(() => useAiEnabled());
    const b = renderHook(() => useAiEnabled());
    expect(a.result.current).toBeNull();
    await waitFor(() => expect(a.result.current).toBe(true));
    await waitFor(() => expect(b.result.current).toBe(true));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/api/review");
  });

  it("is false when the server says disabled", async () => {
    const { useAiEnabled } = await load(() => json({ enabled: false }));
    const { result } = renderHook(() => useAiEnabled());
    await waitFor(() => expect(result.current).toBe(false));
  });

  it.each([
    ["a non-ok response", () => json({ error: "x" }, false)],
    ["a network error", () => Promise.reject(new Error("offline"))],
  ])("is false on %s", async (_label, impl) => {
    const { useAiEnabled } = await load(impl);
    const { result } = renderHook(() => useAiEnabled());
    await waitFor(() => expect(result.current).toBe(false));
  });

  it("does not update state after unmount", async () => {
    const { useAiEnabled } = await load(() => json({ enabled: true }));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = renderHook(() => useAiEnabled());
    unmount();
    await Promise.resolve();
    expect(error).not.toHaveBeenCalled();
  });

  // Documents BUG-07: a transient failure is cached for the whole session.
  it("keeps a failed result for later mounts (BUG-07)", async () => {
    let calls = 0;
    const { useAiEnabled, fetchMock } = await load(() => (calls++ === 0 ? Promise.reject(new Error("blip")) : json({ enabled: true })));
    const first = renderHook(() => useAiEnabled());
    await waitFor(() => expect(first.result.current).toBe(false));
    const second = renderHook(() => useAiEnabled());
    await waitFor(() => expect(second.result.current).toBe(false));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("useProgress / useStatuses (PROGRESS-007, 008)", () => {
  afterEach(() => localStorage.clear());

  it("useProgress reacts to a submission", () => {
    const { result } = renderHook(() => useProgress("ex"));
    expect(result.current).toEqual({ solved: false, submissions: 0 });
    act(() => recordSubmission("ex", "pass"));
    expect(result.current).toMatchObject({ solved: true, submissions: 1, lastVerdict: "pass" });
  });

  it("useStatuses tracks draft and solved status", () => {
    const { result } = renderHook(() => useStatuses(["a", "b"]));
    expect(result.current).toEqual({ a: "not-started", b: "not-started" });
    act(() => saveCode("a", "draft", "starter"));
    act(() => recordSubmission("b", "pass"));
    expect(result.current).toEqual({ a: "in-progress", b: "solved" });
  });

  it("keeps the same object identity when nothing changed", () => {
    const { result, rerender } = renderHook(() => useStatuses(["a", "b"]));
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
    act(() => saveCode("unrelated", "x", "y"));
    expect(result.current).toBe(first);
  });

  it("handles an empty list and duplicate ids", () => {
    expect(renderHook(() => useStatuses([])).result.current).toBeDefined();
    const { result } = renderHook(() => useStatuses(["a", "a"]));
    expect(result.current).toEqual({ a: "not-started" });
  });

  it("refreshes on a cross-tab storage event for rip: keys only (HOME-006)", () => {
    const { result } = renderHook(() => useStatuses(["a"]));
    localStorage.setItem("rip:progress:a", JSON.stringify({ solved: true, submissions: 1 }));
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "other:key" })));
    expect(result.current.a).toBe("not-started");
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: "rip:progress:a" })));
    expect(result.current.a).toBe("solved");
  });

  // Documents BUG-06: clear() fires a storage event with key === null.
  it("does not refresh on localStorage.clear() from another tab (BUG-06)", () => {
    const { result } = renderHook(() => useStatuses(["a"]));
    localStorage.setItem("rip:progress:a", JSON.stringify({ solved: true, submissions: 1 }));
    act(() => void window.dispatchEvent(new StorageEvent("storage", { key: null })));
    expect(result.current.a).toBe("not-started");
  });
});
