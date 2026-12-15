import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DesignDraft } from "@/system-design/types";
import { getDesignStatus, isStale, loadDraft, saveDraft } from "@/lib/design-progress";
import { getStatus, recordSubmission } from "@/lib/progress";

function createStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: vi.fn((key: string) => data.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => void data.set(key, value)),
    removeItem: vi.fn((key: string) => void data.delete(key)),
  };
}

const assessment = {
  overall: "junior" as const,
  sections: { ui: "mid" as const, api: "senior" as const, data: "junior" as const },
  summary: "The data model stays on strings.",
  moveUp: "Separate the typed text from the selected value.",
  ui: "one component",
  api: "strings",
  data: "query",
};

function draft(overrides: Partial<DesignDraft> = {}): DesignDraft {
  return { ui: "", api: "", data: "", updatedAt: 1, ...overrides };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", createStorage());
});

describe("design draft status", () => {
  it("starts not started and removes an empty draft", () => {
    expect(getDesignStatus("autocomplete")).toBe("not-started");
    saveDraft("autocomplete", draft({ ui: "   ", api: " ", data: "" }));
    expect(loadDraft("autocomplete")).toBeNull();
    expect(localStorage.getItem("rip:design:autocomplete")).toBeNull();
  });

  it("moves from draft to a placed level, and keeps that level while the text is stale", () => {
    saveDraft("autocomplete", draft({ ui: "one component", api: "strings", data: "query" }));
    expect(getDesignStatus("autocomplete")).toBe("draft");

    saveDraft("autocomplete", draft({ ui: "one component", api: "strings", data: "query", submittedAt: 2, assessment }));
    expect(getDesignStatus("autocomplete")).toBe("junior");

    saveDraft(
      "autocomplete",
      draft({ ui: "one component, edited", api: "strings", data: "query", submittedAt: 2, assessment }),
    );
    expect(getDesignStatus("autocomplete")).toBe("junior");
    expect(isStale(loadDraft("autocomplete")!)).toBe(true);
  });

  it("reports submitted when a submit could not be placed", () => {
    saveDraft("autocomplete", draft({ ui: "a", api: "b", data: "c", submittedAt: 2, placementError: true }));
    expect(getDesignStatus("autocomplete")).toBe("submitted");
  });

  it("ignores corrupt storage", () => {
    localStorage.setItem("rip:design:autocomplete", "{nope");
    expect(getDesignStatus("autocomplete")).toBe("not-started");
    expect(loadDraft("autocomplete")).toBeNull();
  });

  it("does not change coding progress", () => {
    recordSubmission("state-counter", "pass");
    saveDraft("autocomplete", draft({ ui: "a", api: "b", data: "c", submittedAt: 2, assessment }));
    expect(getStatus("state-counter")).toBe("solved");
    expect(localStorage.getItem("rip:code:state-counter")).toBeNull();
  });
});
