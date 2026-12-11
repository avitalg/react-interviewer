import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { allExercises } from "@/exercises/all";
import { getFollowingExercises } from "@/exercises";
import { topics } from "@/exercises/topics";
import { pickSuggestions } from "@/lib/suggestions";

describe("getFollowingExercises", () => {
  const first = allExercises[0];
  const last = allExercises[allExercises.length - 1];

  it("starts at the next exercise and excludes the current one", () => {
    const following = getFollowingExercises(first.id);
    expect(following.map((exercise) => exercise.id)).toEqual(allExercises.slice(1).map((exercise) => exercise.id));
    expect(following.some((exercise) => exercise.id === first.id)).toBe(false);
  });

  it("wraps from the last exercise back to the start", () => {
    const following = getFollowingExercises(last.id);
    expect(following[0]?.id).toBe(first.id);
    expect(following.at(-1)?.id).toBe(allExercises[allExercises.length - 2]?.id);
    expect(following).toHaveLength(allExercises.length - 1);
    expect(following.some((exercise) => exercise.id === last.id)).toBe(false);
  });

  it("includes the topic title", () => {
    const following = getFollowingExercises(first.id);
    const topic = topics.find((item) => item.id === following[0]?.topic);
    expect(following[0]?.topicTitle).toBe(topic?.title);
  });

  it("returns nothing for an unknown exercise", () => {
    expect(getFollowingExercises("missing")).toEqual([]);
  });
});

describe("pickSuggestions", () => {
  const following = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }, { id: "e" }];

  it("keeps curriculum order when nothing is solved", () => {
    expect(pickSuggestions(following, {}).map((exercise) => exercise.id)).toEqual(["a", "b", "c"]);
  });

  it("prefers unsolved exercises and keeps their order", () => {
    expect(
      pickSuggestions(following, {
        a: "solved",
        b: "in-progress",
        c: "solved",
        d: "not-started",
        e: "solved",
      }).map((exercise) => exercise.id),
    ).toEqual(["b", "d", "a"]);
  });

  it("fills with solved exercises only when fewer than three are unsolved", () => {
    expect(
      pickSuggestions(following, {
        a: "solved",
        b: "solved",
        c: "not-started",
        d: "solved",
        e: "solved",
      }).map((exercise) => exercise.id),
    ).toEqual(["c", "a", "b"]);
  });

  it("keeps curriculum order when every exercise is solved", () => {
    expect(
      pickSuggestions(following, {
        a: "solved",
        b: "solved",
        c: "solved",
        d: "solved",
        e: "solved",
      }).map((exercise) => exercise.id),
    ).toEqual(["a", "b", "c"]);
  });

  it("returns a shorter list when the catalog has fewer exercises", () => {
    expect(pickSuggestions([{ id: "a" }, { id: "b" }], { a: "solved" }).map((exercise) => exercise.id)).toEqual(["b", "a"]);
  });
});
