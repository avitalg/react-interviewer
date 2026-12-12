import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TaskPanel } from "@/components/workspace/TaskPanel";
import { makeExercise } from "./helpers/factories";

describe("TaskPanel accessibility (BUG-26, BUG-27)", () => {
  const exercise = makeExercise();

  it("exposes requirement status icons as images with a name", () => {
    const requirements = [
      { id: "a", text: "First" },
      { id: "b", text: "Second" },
      { id: "c", text: "Third" },
    ];
    const statuses = { [requirements[0].id]: "pass", [requirements[1].id]: "fail" } as const;
    render(<TaskPanel exercise={{ ...exercise, requirements }} statuses={statuses} />);
    expect(screen.getByRole("img", { name: "Passed" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Not met" })).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: "Not checked yet" })).toHaveLength(requirements.length - 2);
  });

  it("makes the scrollable task details reachable by keyboard", () => {
    render(<TaskPanel exercise={exercise} />);
    const region = screen.getByRole("region", { name: "Task details" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(within(region).getByRole("heading", { name: "Requirements" })).toBeInTheDocument();
  });
});
