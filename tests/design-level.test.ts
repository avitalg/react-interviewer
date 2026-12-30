import { describe, expect, it } from "vitest";
import { clampPlacement, lowestLevel } from "@/lib/design-level";

describe("lowestLevel", () => {
  it("picks the weakest section", () => {
    expect(lowestLevel(["senior", "mid", "junior"])).toBe("junior");
    expect(lowestLevel(["senior", "senior", "mid"])).toBe("mid");
    expect(lowestLevel(["senior", "senior", "senior"])).toBe("senior");
  });
});

describe("clampPlacement", () => {
  it("lowers an overall score that sits above the weakest section", () => {
    const placed = clampPlacement({
      overall: "senior",
      sections: { ui: "mid", api: "senior", data: "junior" },
      summary: "The API is the strong part.",
      moveUp: "Give options an id.",
    });
    expect(placed.overall).toBe("junior");
    expect(placed.summary).toBe("The API is the strong part.");
  });

  it("keeps an overall score that already matches the weakest section", () => {
    const response = {
      overall: "mid" as const,
      sections: { ui: "senior" as const, api: "mid" as const, data: "senior" as const },
      summary: "Solid.",
      moveUp: "Handle a stale response.",
    };
    expect(clampPlacement(response)).toBe(response);
  });
});
