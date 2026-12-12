import { beforeEach, describe, expect, it, vi } from "vitest";
import { getStatus, loadCode, loadProgress, recordSubmission, saveCode } from "@/lib/progress";

function createStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => void data.set(key, value)),
    removeItem: vi.fn((key: string) => void data.delete(key)),
  };
}

let storage: ReturnType<typeof createStorage>;

beforeEach(() => {
  storage = createStorage();
  vi.stubGlobal("localStorage", storage);
});

describe("saveCode / loadCode (PROGRESS-001, 002)", () => {
  it("stores changed code and clears the entry when it equals the starter", () => {
    saveCode("ex", "changed", "starter");
    expect(loadCode("ex")).toBe("changed");
    expect(storage.data.get("rip:code:ex")).toBe("changed");

    saveCode("ex", "starter", "starter");
    expect(loadCode("ex")).toBeNull();
    expect(storage.data.has("rip:code:ex")).toBe(false);
  });

  it("does not write when nothing changed", () => {
    saveCode("ex", "same", "starter");
    saveCode("ex", "same", "starter");
    expect(storage.setItem).toHaveBeenCalledTimes(1);

    saveCode("untouched", "starter", "starter");
    expect(storage.removeItem).not.toHaveBeenCalled();
  });
});

describe("recordSubmission / loadProgress (PROGRESS-003)", () => {
  it("starts empty", () => {
    expect(loadProgress("ex")).toEqual({ solved: false, submissions: 0 });
  });

  it("accumulates submissions and keeps the last verdict", () => {
    recordSubmission("ex", "not-yet");
    recordSubmission("ex", "partial");
    expect(loadProgress("ex")).toEqual({ solved: false, submissions: 2, lastVerdict: "partial" });
    recordSubmission("ex", "pass");
    expect(loadProgress("ex")).toEqual({ solved: true, submissions: 3, lastVerdict: "pass" });
  });

  it("never un-solves an exercise after a later failure (REVIEW-003)", () => {
    recordSubmission("ex", "pass");
    recordSubmission("ex", "not-yet");
    expect(loadProgress("ex")).toMatchObject({ solved: true, submissions: 2, lastVerdict: "not-yet" });
  });

  it("keeps exercises independent", () => {
    recordSubmission("a", "pass");
    expect(loadProgress("b")).toEqual({ solved: false, submissions: 0 });
  });
});

describe("getStatus (PROGRESS-004)", () => {
  it("is not-started with no data", () => {
    expect(getStatus("ex")).toBe("not-started");
  });

  it("is in-progress with only a draft", () => {
    saveCode("ex", "draft", "starter");
    expect(getStatus("ex")).toBe("in-progress");
  });

  it("is in-progress with only a failed submission", () => {
    recordSubmission("ex", "not-yet");
    expect(getStatus("ex")).toBe("in-progress");
  });

  it("is solved after a pass, even if the draft is reset", () => {
    recordSubmission("ex", "pass");
    saveCode("ex", "starter", "starter");
    expect(getStatus("ex")).toBe("solved");
  });

  it("returns to not-started when the only draft is reset (WORKSPACE-004)", () => {
    saveCode("ex", "draft", "starter");
    saveCode("ex", "starter", "starter");
    expect(getStatus("ex")).toBe("not-started");
  });
});

describe("corrupt stored progress (PROGRESS-005, HOME-004)", () => {
  it.each([
    ["not json", "not json"],
    ["empty string", ""],
    ["json null", "null"],
  ])("treats %s as not started", (_label, raw) => {
    storage.data.set("rip:progress:ex", raw);
    expect(loadProgress("ex")).toEqual({ solved: false, submissions: 0 });
    expect(getStatus("ex")).toBe("not-started");
  });

  it("coerces bad field types", () => {
    storage.data.set("rip:progress:ex", JSON.stringify({ solved: "yes", submissions: "abc" }));
    expect(loadProgress("ex")).toEqual({ solved: true, submissions: 0, lastVerdict: undefined });
  });

  it("recovers on the next submission", () => {
    storage.data.set("rip:progress:ex", "{broken");
    recordSubmission("ex", "partial");
    expect(loadProgress("ex")).toMatchObject({ solved: false, submissions: 1, lastVerdict: "partial" });
  });
});

describe("unavailable storage (PROGRESS-006, WORKSPACE-025)", () => {
  beforeEach(() => {
    const boom = () => {
      throw new Error("SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: boom, setItem: boom, removeItem: boom });
  });

  it("returns defaults and does not throw", () => {
    expect(loadCode("ex")).toBeNull();
    expect(loadProgress("ex")).toEqual({ solved: false, submissions: 0 });
    expect(getStatus("ex")).toBe("not-started");
  });

  it("swallows write failures", () => {
    expect(() => saveCode("ex", "draft", "starter")).not.toThrow();
    expect(() => recordSubmission("ex", "pass")).not.toThrow();
  });
});
