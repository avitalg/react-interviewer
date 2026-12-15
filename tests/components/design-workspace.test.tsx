import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PromptWorkspace } from "@/components/system-design/PromptWorkspace";
import { autocompletePrompt } from "@/system-design/prompts/autocomplete";
import { trackEvent } from "@/lib/analytics";
import { getStatus } from "@/lib/progress";

const example = {
  junior: {
    ui: "One widget.",
    api: "A string list.",
    data: "A query string.",
    leavesOpen: "Keyboard is still open.",
  },
  mid: {
    ui: "Split input.",
    api: "Option objects.",
    data: "An index.",
    leavesOpen: "The index goes stale.",
  },
  senior: {
    ui: "A portal.",
    api: "getOptionLabel lives here.",
    data: "Highlight by id.",
    leavesOpen: "Use a combobox primitive.",
  },
};

const placement = {
  overall: "junior",
  sections: { ui: "mid", api: "senior", data: "junior" },
  summary: "The data model stays on strings.",
  moveUp: "Separate the typed text from the selected value.",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function fill(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("UI components"), "One component");
  await user.type(screen.getByLabelText("API"), "String options");
  await user.type(screen.getByLabelText("Data model"), "Query and selected");
}

describe("PromptWorkspace", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
  });

  it("asks for architecture, then data model, then interface, each with a hint", () => {
    render(<PromptWorkspace prompt={autocompletePrompt} />);

    const boxes = screen.getAllByRole("textbox");
    expect(boxes.map((box) => box.id)).toEqual(["autocomplete-ui", "autocomplete-data", "autocomplete-api"]);
    expect(screen.getByLabelText("Data model")).toHaveAccessibleDescription(/server or starts on the client/i);
    expect(screen.getByLabelText("API")).toHaveAccessibleDescription(/method, path, parameters/i);
  });

  it("keeps submit and the example locked until every field has text and the answer is submitted", async () => {
    const user = userEvent.setup();
    render(<PromptWorkspace prompt={autocompletePrompt} />);

    expect(screen.getByRole("img", { name: /city field containing san/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "See answer" })).toBeDisabled();
    expect(screen.getByText("Submit your answer to see an example.")).toBeInTheDocument();
    expect(screen.queryByText("Keyboard is still open.")).not.toBeInTheDocument();
    expect(screen.queryByText(/incorrect|solved/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("UI components"), "Only one section");
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  });

  it("unlocks the example after a failed review without showing it", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => json({ error: "AI review is not configured." }, 503)),
    );
    render(<PromptWorkspace prompt={autocompletePrompt} />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByText("The level could not be placed.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "See answer" })).toBeEnabled();
    expect(screen.queryByText("Keyboard is still open.")).not.toBeInTheDocument();
    expect(screen.getByLabelText("UI components")).toHaveValue("One component");
    expect(trackEvent).toHaveBeenCalledWith("design_submit", { prompt_id: "autocomplete", level: "unavailable" });
    expect(getStatus("state-counter")).toBe("not-started");
  });

  it("shows the placement, then the example only after See answer, and hides it again on edit", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo) => {
        const url = String(input);
        if (url.includes("/api/system-design-review")) return json(placement);
        if (url.includes("/api/system-design-example/")) return json({ solution: example });
        return json({ error: "missing" }, 404);
      }),
    );
    render(<PromptWorkspace prompt={autocompletePrompt} />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(await screen.findByRole("heading", { name: "This reads as a junior-level answer." })).toBeInTheDocument();
    expect(screen.getByText("The data model stays on strings.")).toBeInTheDocument();
    expect(screen.getByRole("listitem", { name: "UI components Mid" })).toBeInTheDocument();
    expect(screen.queryByText("Keyboard is still open.")).not.toBeInTheDocument();
    expect(screen.queryByText("getOptionLabel lives here.")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Data model")).toHaveValue("Query and selected");

    await user.click(screen.getByRole("button", { name: "See answer" }));
    expect(await screen.findByText("Keyboard is still open.")).toBeInTheDocument();
    expect(trackEvent).toHaveBeenCalledWith("design_solution_open", { prompt_id: "autocomplete", level: "junior" });

    await user.click(screen.getByRole("tab", { name: "Senior" }));
    expect(screen.getByText("getOptionLabel lives here.")).toBeInTheDocument();
    expect(screen.queryByText("Keyboard is still open.")).not.toBeInTheDocument();

    await user.type(screen.getByLabelText("UI components"), "!");
    expect(screen.getByText("Submit again to update your level.")).toBeInTheDocument();
    expect(screen.queryByText("getOptionLabel lives here.")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "See answer" })).toBeEnabled();
    expect(screen.getByLabelText("UI components")).toHaveValue("One component!");
  });

  it("keeps text typed while a review is in flight", async () => {
    const user = userEvent.setup();
    let release: (value: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((resolve) => (release = resolve))),
    );
    render(<PromptWorkspace prompt={autocompletePrompt} />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Submit" }));
    await user.type(screen.getByLabelText("API"), " plus extra");
    release(json(placement));

    expect(await screen.findByText("Submit again to update your level.")).toBeInTheDocument();
    expect(screen.getByLabelText("API")).toHaveValue("String options plus extra");
  });

  it("ignores a review that finishes after Reset", async () => {
    const user = userEvent.setup();
    let release: (value: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((resolve) => (release = resolve))),
    );
    render(<PromptWorkspace prompt={autocompletePrompt} />);
    await fill(user);
    await user.click(screen.getByRole("button", { name: "Submit" }));
    await user.click(screen.getByRole("button", { name: "Reset" }));
    release(json(placement));

    await waitFor(() => expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled());
    expect(screen.getByLabelText("API")).toHaveValue("");
    expect(screen.queryByRole("heading", { name: /reads as/ })).not.toBeInTheDocument();
  });
});
