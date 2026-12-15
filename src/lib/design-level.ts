import type { DesignLevel, DesignReviewResponse } from "@/system-design/types";

const rank: Record<DesignLevel, number> = { junior: 0, mid: 1, senior: 2 };

/** The weakest level in the list. Junior is below mid, mid is below senior. */
export function lowestLevel(levels: DesignLevel[]): DesignLevel {
  return levels.reduce((lowest, level) => (rank[level] < rank[lowest] ? level : lowest));
}

/** The overall level is the lowest section level, even if the model scored it higher. */
export function clampPlacement(response: DesignReviewResponse): DesignReviewResponse {
  const overall = lowestLevel([response.sections.ui, response.sections.api, response.sections.data]);
  return overall === response.overall ? response : { ...response, overall };
}
