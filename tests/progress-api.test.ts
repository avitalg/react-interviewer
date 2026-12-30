import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const authState = { userId: null as string | null };
vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: authState.userId }),
}));

const queryProgress = vi.fn();
const upsertProgress = vi.fn();
vi.mock("@/lib/db", () => ({
  queryProgress: (...args: unknown[]) => queryProgress(...args),
  upsertProgress: (...args: unknown[]) => upsertProgress(...args),
}));

vi.mock("@vercel/functions", () => ({ metric: vi.fn() }));

const { GET, PUT } = await import("@/app/api/progress/route");

beforeEach(() => {
  authState.userId = null;
  queryProgress.mockReset();
  upsertProgress.mockReset();
});

describe("/api/progress", () => {
  it("returns 401 when signed out", async () => {
    expect((await GET()).status).toBe(401);
    const put = await PUT(
      new Request("http://localhost/api/progress", {
        method: "PUT",
        body: JSON.stringify({ records: [] }),
      }),
    );
    expect(put.status).toBe(401);
    expect(queryProgress).not.toHaveBeenCalled();
  });

  it("stores solved state and ignores a code field", async () => {
    authState.userId = "user_1";
    upsertProgress.mockResolvedValue(undefined);
    const res = await PUT(
      new Request("http://localhost/api/progress", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          records: [
            {
              exerciseId: "state-counter",
              solved: true,
              submissions: 2,
              lastVerdict: "pass",
              code: "function App() { return null; }",
            },
          ],
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(upsertProgress).toHaveBeenCalledWith("user_1", [
      { exerciseId: "state-counter", solved: true, submissions: 2, lastVerdict: "pass" },
    ]);
  });

  it("saves the known exercises when one ID no longer exists", async () => {
    authState.userId = "user_1";
    const record = { solved: true, submissions: 1 };
    const res = await PUT(
      new Request("http://localhost/api/progress", {
        method: "PUT",
        body: JSON.stringify({
          records: [
            { exerciseId: "removed-exercise", ...record },
            { exerciseId: "state-counter", ...record },
          ],
        }),
      }),
    );
    expect(res.status).toBe(200);
    expect(upsertProgress).toHaveBeenCalledWith("user_1", [
      { exerciseId: "state-counter", ...record, lastVerdict: null },
    ]);
  });
});
