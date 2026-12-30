import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const run = vi.fn();
const transaction = vi.fn();
vi.mock("@neondatabase/serverless", () => ({
  neon: () => Object.assign((strings: TemplateStringsArray) => run(strings.join("?")), { transaction }),
}));

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("DATABASE_URL", "postgres://test");
  run.mockReset().mockResolvedValue([]);
  transaction.mockReset().mockResolvedValue([]);
});

describe("ensureProgressSchema", () => {
  it("retries after a failed attempt and then creates the table only once", async () => {
    const { ensureProgressSchema } = await import("@/lib/db");
    run.mockRejectedValueOnce(new Error("connection reset"));
    await expect(ensureProgressSchema()).rejects.toThrow("connection reset");
    await ensureProgressSchema();
    await ensureProgressSchema();
    expect(run).toHaveBeenCalledTimes(2);
  });
});

describe("upsertProgress", () => {
  it("sends every record in one transaction", async () => {
    const { upsertProgress } = await import("@/lib/db");
    const record = { solved: true, submissions: 1, lastVerdict: "pass" };
    await upsertProgress("user_1", [
      { exerciseId: "a", ...record },
      { exerciseId: "b", ...record },
    ]);
    expect(transaction).toHaveBeenCalledTimes(1);
    expect(transaction.mock.calls[0][0]).toHaveLength(2);
  });
});
