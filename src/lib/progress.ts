import { useMemo, useSyncExternalStore } from "react";
import type { Verdict } from "@/lib/checks/verdict";

export type ExerciseStatus = "not-started" | "in-progress" | "solved";

export interface Progress {
  solved: boolean;
  submissions: number;
  lastVerdict?: Verdict;
}

const codePrefix = "rip:code:";
const codeKey = (id: string) => `${codePrefix}${id}`;
const progressKey = (id: string) => `rip:progress:${id}`;

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith("rip:")) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Storage full or unavailable: progress just won't persist.
  }
  emit();
}

export function loadCode(id: string): string | null {
  return read(codeKey(id));
}

/** Saving the starter code itself clears the entry, so an untouched exercise stays "Not started". */
export function saveCode(id: string, code: string, starterCode: string) {
  const next = code === starterCode ? null : code;
  if (read(codeKey(id)) === next) return;
  write(codeKey(id), next);
}

function parseProgress(raw: string | null): Progress {
  if (!raw) return { solved: false, submissions: 0 };
  try {
    const parsed = JSON.parse(raw) as Partial<Progress>;
    return { solved: Boolean(parsed.solved), submissions: Number(parsed.submissions) || 0, lastVerdict: parsed.lastVerdict };
  } catch {
    return { solved: false, submissions: 0 };
  }
}

export function loadProgress(id: string): Progress {
  return parseProgress(read(progressKey(id)));
}

export function writeProgress(id: string, progress: Progress) {
  write(progressKey(id), JSON.stringify(progress));
}

/** Exercise IDs that have a stored key starting with `prefix`. */
function storedIds(prefix: string): string[] {
  if (typeof localStorage === "undefined") return [];
  const ids: string[] = [];
  try {
    for (let index = 0; index < localStorage.length; index += 1) {
      const key = localStorage.key(index);
      if (key?.startsWith(prefix) && key.length > prefix.length) ids.push(key.slice(prefix.length));
    }
  } catch {
    return [];
  }
  return ids;
}

/** Progress records currently stored in this browser. Draft code is not included. */
export function listLocalProgress(): { exerciseId: string; progress: Progress }[] {
  return storedIds("rip:progress:").map((exerciseId) => ({ exerciseId, progress: loadProgress(exerciseId) }));
}

/** The account that owns the progress records in this browser. Unset while they are anonymous. */
const accountUserKey = "rip:account-user";
const stashKey = (userId: string) => `rip:stash:${userId}`;

export function readAccountUser(): string | null {
  return read(accountUserKey);
}

export function writeAccountUser(userId: string) {
  write(accountUserKey, userId);
}

/** The owning account, or "" while anonymous. Changes on sign-in and sign-out, also from another tab. */
export function useAccountOwner(): string {
  return useSyncExternalStore(
    subscribe,
    () => readAccountUser() ?? "",
    () => "",
  );
}

interface AccountStash {
  progress: { exerciseId: string; progress: Progress }[];
  drafts: { exerciseId: string; code: string }[];
}

/**
 * Set the owning account's progress and drafts aside, so whoever uses this browser next starts clean.
 * They are kept, not deleted: progress may not have reached the account yet, and drafts are only here.
 */
export function stashAccountProgress() {
  const owner = readAccountUser();
  if (!owner) return;
  const drafts = storedIds(codePrefix).map((exerciseId) => ({ exerciseId, code: loadCode(exerciseId) ?? "" }));
  const stash: AccountStash = { progress: listLocalProgress(), drafts };
  write(stashKey(owner), JSON.stringify(stash));
  for (const { exerciseId } of stash.progress) write(progressKey(exerciseId), null);
  for (const { exerciseId } of stash.drafts) write(codeKey(exerciseId), null);
  // Last, so anything watching the owner reads storage that is already clean.
  write(accountUserKey, null);
}

/** What was set aside for `userId`, if anything. */
export function readStash(userId: string): AccountStash {
  try {
    const parsed = JSON.parse(read(stashKey(userId)) ?? "{}") as Partial<AccountStash>;
    return { progress: parsed.progress ?? [], drafts: parsed.drafts ?? [] };
  } catch {
    return { progress: [], drafts: [] };
  }
}

/**
 * Put a set-aside draft back. It replaces anything typed for that exercise while signed out,
 * which may be someone else's and must not cost the account its saved work.
 */
export function restoreDraft(id: string, code: string) {
  write(codeKey(id), code);
}

export function clearStash(userId: string) {
  write(stashKey(userId), null);
}

export function recordSubmission(id: string, verdict: Verdict) {
  const progress = loadProgress(id);
  const next: Progress = {
    solved: progress.solved || verdict === "pass",
    submissions: progress.submissions + 1,
    lastVerdict: verdict,
  };
  write(progressKey(id), JSON.stringify(next));
}

export function getStatus(id: string): ExerciseStatus {
  const progress = loadProgress(id);
  if (progress.solved) return "solved";
  if (progress.submissions > 0 || read(codeKey(id)) !== null) return "in-progress";
  return "not-started";
}

export function useProgress(id: string): Progress {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(progressKey(id)),
    () => null,
  );
  return useMemo(() => parseProgress(raw), [raw]);
}

/** Statuses for many exercises at once; the snapshot is a joined string so it stays referentially stable. */
export function useStatuses(ids: string[]): Record<string, ExerciseStatus> {
  const key = ids.join(",");
  const snapshot = useSyncExternalStore(
    subscribe,
    () => key.split(",").map(getStatus).join(","),
    () => "",
  );
  return useMemo(() => {
    const statuses = snapshot ? snapshot.split(",") : [];
    return Object.fromEntries(
      key.split(",").map((id, index) => [id, (statuses[index] as ExerciseStatus | undefined) ?? "not-started"]),
    );
  }, [key, snapshot]);
}
