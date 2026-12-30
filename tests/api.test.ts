import { APICallError } from "ai";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReviewResponse } from "@/lib/review/types";

// `server-only` throws outside the react-server condition; `connection()` needs a request scope.
vi.mock("server-only", () => ({}));
vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

const authState = { userId: null as string | null };
vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: authState.userId }),
}));

const reviewWithAi = vi.fn();
vi.mock("@/lib/review/ai", async (importActual) => ({
  ...(await importActual<typeof import("@/lib/review/ai")>()),
  reviewWithAi: (...args: unknown[]) => reviewWithAi(...args),
}));

const { GET, POST } = await import("@/app/api/review/route");
const { GET: getSolution } = await import("@/app/api/solution/[id]/route");
const { describeAiError, isAiConfigured } = await import("@/lib/review/ai");
const { allExercises } = await import("@/exercises/all");

const exercise = allExercises[0];

const validBody = {
  exerciseId: exercise.id,
  code: "export default function App() { return null; }",
  verdict: "partial",
  checks: [{ requirementId: exercise.requirements[0].id, label: "A check", passed: false, message: "nope" }],
  notes: ["Line 1: a note"],
};

function post(body: unknown, raw = false) {
  return POST(
    new Request("http://localhost/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: raw ? (body as string) : JSON.stringify(body),
    }),
  );
}

const aiResponse: ReviewResponse = { good: ["ok"], issues: [], bestPractices: [], edits: [] };

beforeEach(() => {
  authState.userId = null;
  vi.stubEnv("AI_GATEWAY_API_KEY", "test-key");
  vi.stubEnv("VERCEL_OIDC_TOKEN", "");
  reviewWithAi.mockReset();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("GET /api/review (API-001)", () => {
  it("reports enabled when a gateway key is set", async () => {
    expect(await (await GET()).json()).toEqual({ enabled: true });
  });

  it("reports enabled when only an OIDC token is set", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    vi.stubEnv("VERCEL_OIDC_TOKEN", "token");
    expect(isAiConfigured()).toBe(true);
  });

  it("reports disabled when neither is set", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    expect(await (await GET()).json()).toEqual({ enabled: false });
  });
});

describe("POST /api/review", () => {
  it("returns 503 when AI is not configured (API-002)", async () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "");
    const res = await post(validBody);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "AI review is not configured." });
    expect(reviewWithAi).not.toHaveBeenCalled();
  });

  it.each([
    ["malformed JSON", "{", true],
    ["empty body", "", true],
    ["JSON null", null, false],
  ])("returns 400 for %s (API-003)", async (_label, body, raw) => {
    const res = await post(body, raw);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Invalid review request." });
  });

  it.each([
    ["code over 20000 chars", { ...validBody, code: "x".repeat(20_001) }],
    ["bad verdict", { ...validBody, verdict: "maybe" }],
    ["more than 50 checks", { ...validBody, checks: Array.from({ length: 51 }, () => validBody.checks[0]) }],
    ["more than 30 notes", { ...validBody, notes: Array.from({ length: 31 }, () => "n") }],
    ["exerciseId over 100 chars", { ...validBody, exerciseId: "a".repeat(101) }],
    ["missing code", { ...validBody, code: undefined }],
    ["check with wrong types", { ...validBody, checks: [{ requirementId: 1, label: "x", passed: "yes" }] }],
  ])("returns 400 for %s (API-004)", async (_label, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(reviewWithAi).not.toHaveBeenCalled();
  });

  it("accepts the boundary sizes (API-005)", async () => {
    reviewWithAi.mockResolvedValue(aiResponse);
    const res = await post({
      ...validBody,
      code: "x".repeat(20_000),
      checks: Array.from({ length: 50 }, () => validBody.checks[0]),
      notes: Array.from({ length: 30 }, () => "n"),
    });
    expect(res.status).toBe(200);
  });

  it("returns 401 for a Hard exercise when signed out", async () => {
    const hard = allExercises.find((item) => item.difficulty === "Hard");
    expect(hard).toBeDefined();
    const res = await post({ ...validBody, exerciseId: hard!.id });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "Sign in required." });
    expect(reviewWithAi).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown exercise (API-006)", async () => {
    const res = await post({ ...validBody, exerciseId: "nope" });
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "Unknown exercise." });
  });

  it("returns the reviewer's response on success (API-007)", async () => {
    reviewWithAi.mockResolvedValue(aiResponse);
    const res = await post(validBody);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(aiResponse);
    expect(reviewWithAi).toHaveBeenCalledWith(expect.objectContaining({ id: exercise.id }), validBody);
  });

  it("maps a reviewer failure to an error response without leaking details (API-008)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    reviewWithAi.mockRejectedValue(new Error("secret internal detail at /srv/app.ts:12"));
    const res = await post(validBody);
    const text = await res.text();
    expect(res.status).toBe(502);
    expect(text).not.toContain("secret");
    expect(JSON.parse(text).error).toMatch(/AI review failed/);
    expect(console.error).toHaveBeenCalled();
  });

  it("uses the status from describeAiError for a rate limit", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    reviewWithAi.mockRejectedValue(apiError(429));
    const res = await post(validBody);
    expect(res.status).toBe(429);
  });
});

function apiError(statusCode: number) {
  return new APICallError({ message: "x", url: "https://gateway", requestBodyValues: {}, statusCode });
}

describe("describeAiError (API-008)", () => {
  it.each([
    [401, 503, /rejected the credentials/],
    [403, 503, /rejected the credentials/],
    [402, 503, /out of credits/],
    [429, 429, /rate limited/],
    [500, 502, /AI review failed/],
  ])("maps provider status %i to %i", (provider, status, message) => {
    const result = describeAiError(apiError(provider));
    expect(result.status).toBe(status);
    expect(result.message).toMatch(message);
  });

  it.each(["TimeoutError", "AbortError"])("maps %s to 504", (name) => {
    const error = new Error("t");
    error.name = name;
    expect(describeAiError(error)).toMatchObject({ status: 504 });
  });

  it("maps unknown values to 502", () => {
    expect(describeAiError("boom").status).toBe(502);
    expect(describeAiError(null).status).toBe(502);
  });
});

describe("GET /api/solution/[id]", () => {
  const call = (id: string) =>
    getSolution(new Request(`http://localhost/api/solution/${id}`), {
      params: Promise.resolve({ id }),
    } as never);

  it("returns the solution and explanation for a known id (API-009)", async () => {
    const res = await call(exercise.id);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      solution: exercise.referenceSolution,
      explanation: exercise.solutionExplanation,
    });
  });

  it.each(["nope", "", "../etc/passwd", "a".repeat(5000), "%00", "__proto__"])(
    "returns 404 for unknown id %j (API-010)",
    async (id) => {
      const res = await call(id);
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "Exercise not found" });
    },
  );

  it("serves every open exercise and hides Hard solutions until sign-in", async () => {
    for (const item of allExercises) {
      const status = (await call(item.id)).status;
      expect(status, item.id).toBe(item.difficulty === "Hard" ? 401 : 200);
    }
  });

  it("returns a Hard solution after sign-in", async () => {
    const hard = allExercises.find((item) => item.difficulty === "Hard");
    expect(hard).toBeDefined();
    authState.userId = "user_1";
    const res = await call(hard!.id);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      solution: hard!.referenceSolution,
      explanation: hard!.solutionExplanation,
    });
  });
});
