import type { Progress } from "@/lib/progress";

export interface AccountProgress extends Progress {
  exerciseId: string;
}

/** Solved stays solved. The higher submission count wins, and its verdict is kept. */
export function mergeProgress(local: Progress, remote: Progress): Progress {
  const submissions = Math.max(local.submissions, remote.submissions);
  const source = remote.submissions > local.submissions ? remote : local;
  const fallback = source === local ? remote : local;
  return {
    solved: local.solved || remote.solved,
    submissions,
    lastVerdict: source.lastVerdict ?? fallback.lastVerdict,
  };
}

export function mergeProgressLists(local: AccountProgress[], remote: AccountProgress[]): AccountProgress[] {
  const byId = new Map<string, AccountProgress>();
  for (const record of remote) byId.set(record.exerciseId, record);
  for (const record of local) {
    const existing = byId.get(record.exerciseId);
    byId.set(
      record.exerciseId,
      existing
        ? { exerciseId: record.exerciseId, ...mergeProgress(record, existing) }
        : record,
    );
  }
  return [...byId.values()];
}
