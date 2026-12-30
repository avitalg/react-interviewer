import { useMemo, useSyncExternalStore } from "react";
import type { DesignAssessment, DesignDraft, DesignStatus } from "@/design-system/types";

const storageKey = (id: string) => `rip:design:${id}`;

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key?.startsWith("rip:design:")) listener();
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
    // Storage full or unavailable: the draft just won't persist.
  }
  emit();
}

function isBlank(draft: DesignDraft): boolean {
  return !draft.ui.trim() && !draft.api.trim() && !draft.data.trim() && draft.submittedAt === undefined && !draft.assessment;
}

export function loadDraft(id: string): DesignDraft | null {
  return parseDraft(read(storageKey(id)));
}

function parseDraft(raw: string | null): DesignDraft | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DesignDraft>;
    if (typeof parsed.ui !== "string" || typeof parsed.api !== "string" || typeof parsed.data !== "string") return null;
    return {
      ui: parsed.ui,
      api: parsed.api,
      data: parsed.data,
      submittedAt: typeof parsed.submittedAt === "number" ? parsed.submittedAt : undefined,
      assessment: isAssessment(parsed.assessment) ? parsed.assessment : undefined,
      placementError: parsed.placementError === true ? true : undefined,
      solutionLevel:
        parsed.solutionLevel === "junior" || parsed.solutionLevel === "mid" || parsed.solutionLevel === "senior"
          ? parsed.solutionLevel
          : undefined,
      updatedAt: typeof parsed.updatedAt === "number" ? parsed.updatedAt : 0,
    };
  } catch {
    return null;
  }
}

function isAssessment(value: unknown): value is DesignAssessment {
  if (!value || typeof value !== "object") return false;
  const assessment = value as Partial<DesignAssessment>;
  return (
    isLevel(assessment.overall) &&
    !!assessment.sections &&
    isLevel(assessment.sections.ui) &&
    isLevel(assessment.sections.api) &&
    isLevel(assessment.sections.data) &&
    typeof assessment.summary === "string" &&
    typeof assessment.moveUp === "string" &&
    typeof assessment.ui === "string" &&
    typeof assessment.api === "string" &&
    typeof assessment.data === "string"
  );
}

function isLevel(value: unknown): value is DesignAssessment["overall"] {
  return value === "junior" || value === "mid" || value === "senior";
}

/** An all-empty draft with no submit is removed, so an untouched prompt stays "Not started". */
export function saveDraft(id: string, draft: DesignDraft | null) {
  const next = draft === null || isBlank(draft) ? null : JSON.stringify(draft);
  if (read(storageKey(id)) === next) return;
  write(storageKey(id), next);
}

export function isStale(draft: DesignDraft): boolean {
  const assessment = draft.assessment;
  if (!assessment) return false;
  return draft.ui !== assessment.ui || draft.api !== assessment.api || draft.data !== assessment.data;
}

export function getDesignStatus(id: string): DesignStatus {
  const draft = loadDraft(id);
  if (!draft) return "not-started";
  if (draft.assessment) return draft.assessment.overall;
  if (draft.submittedAt) return "submitted";
  if (draft.ui.trim() || draft.api.trim() || draft.data.trim()) return "draft";
  return "not-started";
}

/** Server snapshot is empty so a saved draft does not mismatch the prerender. */
export function useDesignDraft(id: string): DesignDraft | null {
  const raw = useSyncExternalStore(
    subscribe,
    () => read(storageKey(id)),
    () => null,
  );
  return useMemo(() => parseDraft(raw), [raw]);
}

export function useDesignStatuses(ids: string[]): Record<string, DesignStatus> {
  const key = ids.join(",");
  const snapshot = useSyncExternalStore(
    subscribe,
    () => key.split(",").map(getDesignStatus).join(","),
    () => "",
  );
  return useMemo(() => {
    const statuses = snapshot ? snapshot.split(",") : [];
    return Object.fromEntries(
      key.split(",").map((promptId, index) => [promptId, (statuses[index] as DesignStatus | undefined) ?? "not-started"]),
    );
  }, [key, snapshot]);
}
