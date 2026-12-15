import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getDesignExamples } from "@/system-design/prompts/autocomplete-examples";
import type { DesignLevel, DesignPrompt, DesignReviewRequest, DesignReviewResponse } from "@/system-design/types";
import { DEFAULT_REVIEW_MODEL } from "@/lib/review/ai";

const levelSchema = z.enum(["junior", "mid", "senior"]);

const placementSchema = z.object({
  overall: levelSchema,
  sections: z.object({
    ui: levelSchema,
    api: levelSchema,
    data: levelSchema,
  }),
  summary: z
    .string()
    .describe("Two to four sentences on why this write-up sits at the overall level. Cite what the candidate wrote. Do not quote the examples."),
  moveUp: z
    .string()
    .describe("One or two sentences on what would move the write-up up one level. If every section is senior, name the follow-up an interviewer would still ask."),
});

const instructions = `You place a system-design interview answer on a ladder: junior, mid, or senior.

The interview follows the RADIO framework for front end system design. Three parts are written here: the architecture (UI components and their responsibilities), the data model (entities, fields, where each comes from, which component owns it), and the interfaces (component props, plus any server request). Requirements and deep-dive optimizations are not separate sections, so credit a requirement the candidate states or an optimization they raise inside the section where it appears.

Score UI components, data model, and API separately. The overall level is the lowest of those three. A senior API with a junior data model is junior overall.

The server is a black box. Do not reward database schemas, framework or CSS-library debates, tooling, or logging. Do reward naming where computation happens (client or server), where state lives, and the trade-off the candidate chose.

Several different designs can share a level. Do not say the answer is correct, incorrect, a pass, or a fail.

The example answers are calibration only. Do not quote them, paraphrase them, or copy their type names into summary or moveUp. Talk about what the candidate wrote.`;

const ladder = `UI components (architecture)
- Junior. Names the visible pieces and what they render. Does not say what each is responsible for, or where state lives.
- Mid. Each component has a stated responsibility (separation of concerns). Says what is view-local state and what the parent owns. Says whether filtering is client-side or server-side, and why. The component does not hardcode what kind of thing it lists.
- Senior. Separates behavior from presentation (a headless hook or context versus visual pieces). Places the data-fetching and cache concern in its own layer rather than in the view, so the widget stays reusable. Notes the accessibility mechanics (focus stays in the input, active row exposed to assistive technology). Names the popup's rendering concerns (portal, flip, long lists) and says what they would take from an existing combobox primitive instead of rebuilding.

Data model
- Junior. Lists the state (typed text, open, selected) with little more than names. Does not separate data that comes from the server from data that starts on the client.
- Mid. Each field has a type, a source (server-originated, client-persisted, or ephemeral), and an owner. Separates the typed text from the selected value. Models the option as a generic object with an id and a label, not a city-specific shape. Derived data is derived, not stored.
- Senior. Everything mid has, plus request state as one value (idle, loading, success, error) tied to the query that produced it, highlight stored by id, the selected option kept as a whole (not only its id, which is lost when new results arrive), and a stated rule for what happens when a stale response lands. Says what is cached and by what key.

API
- Junior. A props list with data and an onChange callback. No distinction between kinds of props. No server request, or an unspecified one.
- Mid. Props are grouped by purpose (data, callbacks, configuration like disabled or loading). Says what the parent controls versus what the component controls. If the list is fetched, gives the request: method, path, parameters, and response shape.
- Senior. Generic over the option type, with label and value accessors and the data source injected as a load function, so the same widget serves any resource. Selection, input text, and open are independently controlled, with uncontrolled defaults mentioned. Includes render or slot props and says why. The server contract has a limit and a cursor or equivalent, and says how aborted or out-of-order responses are handled. Distinguishes onInputChange (the user typed) from onChange (the user chose).`;

function formatExample(level: DesignLevel, answer: { ui: string; api: string; data: string; leavesOpen: string }): string {
  return `### ${level}
UI components:
${answer.ui}

Data model:
${answer.data}

API:
${answer.api}

What this level leaves open:
${answer.leavesOpen}`;
}

export async function placeDesignAnswer(prompt: DesignPrompt, request: DesignReviewRequest): Promise<DesignReviewResponse> {
  const examples = getDesignExamples(prompt.id);
  const exampleText = examples
    ? (["junior", "mid", "senior"] as const).map((level) => formatExample(level, examples[level])).join("\n\n")
    : "";

  const { output } = await generateText({
    model: process.env.REVIEW_MODEL || DEFAULT_REVIEW_MODEL,
    instructions,
    prompt: `## Ladder
${ladder}

## Interview prompt
${prompt.brief}

## Example answers for calibration only. Do not quote these.
${exampleText}

## Candidate
### UI components
${request.ui}

### Data model
${request.data}

### API
${request.api}`,
    output: Output.object({ schema: placementSchema }),
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(55_000),
  });

  return output;
}
