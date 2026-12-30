export type DesignLevel = "junior" | "mid" | "senior";

export type DesignSectionId = "ui" | "api" | "data";

export interface DesignSection {
  id: DesignSectionId;
  title: "UI components" | "API" | "Data model";
  hint: string;
}

export interface DesignLevelAnswer {
  ui: string;
  api: string;
  data: string;
  /** The "What this level leaves open" note. */
  leavesOpen: string;
}

export interface DesignPrompt {
  id: string;
  title: string;
  /** One line on the index and the home block. */
  summary: string;
  /** The brief under the title. */
  brief: string;
  /** Which figure the prompt page draws. */
  figure: "autocomplete";
  sections: [DesignSection, DesignSection, DesignSection];
}

export interface DesignPromptWithExamples extends DesignPrompt {
  solution: Record<DesignLevel, DesignLevelAnswer>;
}

export interface DesignReviewRequest {
  promptId: string;
  ui: string;
  api: string;
  data: string;
}

export interface DesignReviewResponse {
  overall: DesignLevel;
  sections: Record<DesignSectionId, DesignLevel>;
  /** Why this write-up sits at `overall`, citing what they wrote. */
  summary: string;
  /** What would move the write-up up one level. */
  moveUp: string;
}

/** A placement plus the field text it was computed from. */
export interface DesignAssessment extends DesignReviewResponse {
  ui: string;
  api: string;
  data: string;
}

export interface DesignDraft {
  ui: string;
  api: string;
  data: string;
  /** Set on any completed submit, including when placement fails. Unlocks See answer. */
  submittedAt?: number;
  assessment?: DesignAssessment;
  /** Set when the last submit could not be placed. */
  placementError?: boolean;
  /** Level last selected in the examples. Absent until they open them. */
  solutionLevel?: DesignLevel;
  updatedAt: number;
}

export type DesignStatus = "not-started" | "draft" | "submitted" | DesignLevel;
