import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProgressSync } from "@/components/auth/ProgressSync";
import { syncAccountProgress } from "@/lib/account-progress";
import { getStatus, listLocalProgress, loadCode, loadProgress, recordSubmission, saveCode } from "@/lib/progress";

const clerk = vi.hoisted(() => ({ auth: { isLoaded: true, userId: null as string | null } }));
vi.mock("@clerk/nextjs", () => ({ useAuth: () => clerk.auth }));

type Saved = { exerciseId: string; solved: boolean; submissions: number; lastVerdict?: string };

/** A fake `/api/progress` with one list of records per account. */
function fakeApi({ failWrites = false } = {}) {
  const accounts: Record<string, Saved[]> = {};
  const uploads: Saved[][] = [];
  const state = { user: "", failWrites };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      const records = (accounts[state.user] ??= []);
      if (init?.method !== "PUT") return { ok: true, json: async () => ({ records: [...records] }) };
      if (state.failWrites) return { ok: false };
      const incoming = (JSON.parse(String(init.body)) as { records: Saved[] }).records;
      uploads.push(incoming);
      const ids = new Set(incoming.map((record) => record.exerciseId));
      accounts[state.user] = [...records.filter((record) => !ids.has(record.exerciseId)), ...incoming];
      return { ok: true };
    }),
  );
  const sync = (user: string) => {
    state.user = user;
    return syncAccountProgress(user);
  };
  return { accounts, uploads, state, sync };
}

/** Signing out, as `ProgressSync` sees it. */
function signOut() {
  clerk.auth = { isLoaded: true, userId: null };
  render(<ProgressSync />).unmount();
}

const localIds = () => listLocalProgress().map((record) => record.exerciseId);

beforeEach(() => {
  localStorage.clear();
});

describe("account progress on a shared browser", () => {
  it("moves anonymous progress into the account that signs in", async () => {
    const api = fakeApi();
    recordSubmission("a", "pass");
    await api.sync("user_a");
    expect(api.accounts.user_a).toMatchObject([{ exerciseId: "a", solved: true }]);
  });

  it("keeps the next person's anonymous work after the last account signs out", async () => {
    const api = fakeApi();
    recordSubmission("a", "pass");
    await api.sync("user_a");
    signOut();
    expect(localIds()).toEqual([]);

    recordSubmission("b", "pass");
    await api.sync("user_b");
    expect(api.accounts.user_b.map((record) => record.exerciseId)).toEqual(["b"]);
    expect(localIds()).toEqual(["b"]);
  });

  it("hides the account's drafts after sign-out and restores them on the next sign-in", async () => {
    const api = fakeApi();
    saveCode("a", "// mine", "starter");
    saveCode("b", "// also mine", "starter");
    await api.sync("user_a");
    signOut();
    expect(loadCode("a")).toBeNull();
    expect(getStatus("a")).toBe("not-started");

    saveCode("c", "// typed while signed out", "starter");
    await api.sync("user_a");
    expect(loadCode("a")).toBe("// mine");
    expect(loadCode("b")).toBe("// also mine");
    // The account had no draft here, so nothing replaces it.
    expect(loadCode("c")).toBe("// typed while signed out");
  });

  it("does not lose a saved draft when the same exercise is edited while signed out", async () => {
    const api = fakeApi();
    saveCode("a", "// my finished solution", "starter");
    await api.sync("user_a");
    signOut();

    saveCode("a", "// stray edit", "starter");
    await api.sync("user_a");
    expect(loadCode("a")).toBe("// my finished solution");
  });

  it("does not pass records on when the first upload failed, and retries them later", async () => {
    const api = fakeApi({ failWrites: true });
    recordSubmission("a", "pass");
    await expect(api.sync("user_a")).rejects.toThrow();
    signOut();

    api.state.failWrites = false;
    await api.sync("user_b");
    expect(localIds()).toEqual([]);
    expect(api.accounts.user_b).toEqual([]);

    await api.sync("user_a");
    expect(api.accounts.user_a).toMatchObject([{ exerciseId: "a", solved: true }]);
    expect(loadProgress("a").solved).toBe(true);
  });

  it("uploads only what the account doesn't already have", async () => {
    const api = fakeApi();
    recordSubmission("a", "pass");
    await api.sync("user_a");
    await api.sync("user_a");
    expect(api.uploads).toHaveLength(1);

    recordSubmission("b", "not-yet");
    await api.sync("user_a");
    expect(api.uploads[1].map((record) => record.exerciseId)).toEqual(["b"]);
  });

  it("drops an account response that arrives after sign-out", async () => {
    let respond!: (value: unknown) => void;
    vi.stubGlobal("fetch", vi.fn(() => new Promise((resolve) => (respond = resolve))));
    const syncing = syncAccountProgress("user_a");
    signOut();
    respond({ ok: true, json: async () => ({ records: [{ exerciseId: "a", solved: true, submissions: 1 }] }) });
    await syncing;
    expect(localIds()).toEqual([]);
  });
});
