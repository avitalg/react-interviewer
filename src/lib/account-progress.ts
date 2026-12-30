"use client";

import {
  clearProgressExcept,
  listLocalProgress,
  loadProgress,
  readAccountUser,
  writeAccountUser,
  writeProgress,
} from "@/lib/progress";
import { mergeProgressLists, type AccountProgress } from "@/lib/progress-merge";

let signedIn = false;

export function setProgressSignedIn(next: boolean) {
  signedIn = next;
}

async function readAccount(): Promise<AccountProgress[]> {
  const response = await fetch("/api/progress");
  if (!response.ok) throw new Error("Progress could not be loaded.");
  const body = (await response.json()) as { records?: AccountProgress[] };
  return body.records ?? [];
}

async function writeAccount(records: AccountProgress[]) {
  const response = await fetch("/api/progress", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      records: records.map(({ exerciseId, solved, submissions, lastVerdict }) => ({
        exerciseId,
        solved,
        submissions,
        lastVerdict,
      })),
    }),
  });
  if (!response.ok) throw new Error("Progress could not be saved.");
}

/** Save one exercise's solved state. Draft code is not sent. */
export async function saveAccountProgress(exerciseId: string) {
  if (!signedIn) return;
  const progress = loadProgress(exerciseId);
  try {
    await writeAccount([{ exerciseId, ...progress }]);
  } catch {
    // The browser copy stays. The next sign-in merge retries.
  }
}

/**
 * Merge this browser's progress with the account.
 * A different account on the same browser does not inherit the previous person's records.
 */
export async function syncAccountProgress(userId: string) {
  signedIn = true;
  const previousUser = readAccountUser();
  const local =
    previousUser && previousUser !== userId
      ? []
      : listLocalProgress().map(({ exerciseId, progress }) => ({ exerciseId, ...progress }));
  const remote = await readAccount();
  const merged = mergeProgressLists(local, remote);
  if (previousUser && previousUser !== userId) {
    clearProgressExcept(new Set(merged.map((record) => record.exerciseId)));
  }
  for (const record of merged) {
    writeProgress(record.exerciseId, {
      solved: record.solved,
      submissions: record.submissions,
      lastVerdict: record.lastVerdict,
    });
  }
  if (merged.length > 0) await writeAccount(merged);
  writeAccountUser(userId);
}
