"use client";

import {
  clearStashedProgress,
  listLocalProgress,
  loadProgress,
  readAccountUser,
  readStashedProgress,
  stashAccountProgress,
  writeAccountUser,
  writeProgress,
} from "@/lib/progress";
import { mergeProgress, mergeProgressLists, type AccountProgress } from "@/lib/progress-merge";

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

function localRecords(): AccountProgress[] {
  return listLocalProgress().map(({ exerciseId, progress }) => ({ exerciseId, ...progress }));
}

/**
 * Make `userId` the owner of this browser's records. Anonymous records join the account;
 * another account's records are set aside first.
 */
function claimLocalProgress(userId: string) {
  const owner = readAccountUser();
  if (owner && owner !== userId) stashAccountProgress();
  writeAccountUser(userId);
  for (const { exerciseId, progress } of readStashedProgress(userId)) {
    writeProgress(exerciseId, mergeProgress(loadProgress(exerciseId), progress));
  }
  clearStashedProgress(userId);
}

function differs(record: AccountProgress, saved: AccountProgress | undefined) {
  return (
    !saved ||
    saved.solved !== record.solved ||
    saved.submissions !== record.submissions ||
    saved.lastVerdict !== record.lastVerdict
  );
}

/**
 * Merge this browser's progress with the account.
 * A different account on the same browser does not inherit the previous person's records.
 */
export async function syncAccountProgress(userId: string) {
  signedIn = true;
  // Claim before any request, so a failed sync can't leave these records looking anonymous.
  claimLocalProgress(userId);
  const remote = await readAccount();
  // Signed out or switched accounts while loading: these results are no longer for this browser's user.
  if (readAccountUser() !== userId) return;
  // Read local records after the request, so a submission made while it was in flight is included.
  const merged = mergeProgressLists(localRecords(), remote);
  for (const record of merged) {
    writeProgress(record.exerciseId, {
      solved: record.solved,
      submissions: record.submissions,
      lastVerdict: record.lastVerdict,
    });
  }
  const saved = new Map(remote.map((record) => [record.exerciseId, record]));
  const changed = merged.filter((record) => differs(record, saved.get(record.exerciseId)));
  if (changed.length > 0) await writeAccount(changed);
}
