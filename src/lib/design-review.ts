import "server-only";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getDesignExamples } from "@/design-system/prompts/autocomplete-examples";
import type { DesignLevel, DesignPrompt, DesignReviewRequest, DesignReviewResponse } from "@/design-system/types";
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

const instructions = `You place a design-system interview answer on a ladder: junior, mid, or senior.

Score UI components, API, and data model separately. The overall level is the lowest of those three. A senior API with a junior data model is junior overall.

Several different designs can share a level. Do not say the answer is correct, incorrect, a pass, or a fail.

The example answers are calibration only. Do not quote them, paraphrase them, or copy their type names into summary or moveUp. Talk about what the candidate wrote.`;

const ladder = `Junior. Names the visible pieces, a small props list, and the obvious state: the text in the field and the selected value. Covers the happy path in the picture. Does not cover accessibility, controlled versus uncontrolled as a distinction, or async.

Mid. Options are objects. The text in the field and the selection are different state. Names loading, empty, and disabled. Keyboard highlight, and the combobox / listbox / option roles. Filtering is either inside the component or passed in, and the answer says which.

Senior. Generic over the option type. Selection, input text, and open are independently controlled, with uncontrolled defaults mentioned. Async results can go stale, and the answer says how they are dropped. The list is portaled and can flip. A long list is virtualized. Highlight is stored by id, not by index. Says what they would take from a combobox primitive instead of rebuilding.`;

function formatExample(level: DesignLevel, answer: { ui: string; api: string; data: string; leavesOpen: string }): string {
  return `### ${level}
UI components:
${answer.ui}

API:
${answer.api}

Data model:
${answer.data}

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

### API
${request.api}

### Data model
${request.data}`,
    output: Output.object({ schema: placementSchema }),
    maxRetries: 1,
    abortSignal: AbortSignal.timeout(55_000),
  });

  return output;
}
