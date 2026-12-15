# System design interviews

A new section of React Interviewer. The candidate is shown a component, then writes how they would build it: the UI components, the API, and the data model. Submit reads that write-up and places it on a junior / mid / senior ladder. Example answers stay hidden until the candidate clicks **See answer**, and that click works only after they have submitted.

The first prompt is an autocomplete. The section is built so the next prompt is another widget with the same page, not a one-off screen.

## Why this is not another coding topic

The existing exercises (`/exercise/[id]`) are a starter file, a live preview, and static and runtime checks. A system-design interview does not work that way:

- The prompt is a picture of a widget, not a failing test.
- The answer is a component breakdown, a props contract, and a data model. Several designs can share a level.
- Junior, mid, and senior describe the write-up, not the difficulty of the prompt.
- Placement is a level. There is no pass or fail, and no static or runtime check.

So this section does not join the 12 coding topics, does not use the sandbox, and does not count toward "N solved".

## The page

Route: `/system-design/[id]`. First page: `/system-design/autocomplete`.

```
┌──────────────────────────────────────────────────────────┐
│ Autocomplete                                             │
│ One-sentence brief                                       │
│ ┌──────────────────────────────────────────────────────┐ │
│ │ Image of the widget (open, one row highlighted)      │ │
│ └──────────────────────────────────────────────────────┘ │
│  Empty · Typing · Selected · No matches · Loading       │
├──────────────────────────────────────────────────────────┤
│ UI components     textarea                               │
│ Data model        textarea                               │
│ API               textarea                               │
│                                                          │
│ [ Submit ]   [ See answer ]  (disabled until submit)     │
│                                                          │
│ This reads as a junior-level answer.                     │
│ UI components Mid · Data model Junior · API Senior       │
│ Why, tied to what they wrote, and what would move it up. │
└──────────────────────────────────────────────────────────┘
```

The image stays put when the examples open, so the picture is still there while reading one. There is no Solution tab. The three fields, Submit, the placement, and **See answer** share one page.

The sections follow the RADIO framework from the GreatFrontEnd front end system design playbook (Requirements, Architecture, Data model, Interface, Optimizations). A single component question needs three of the five: architecture, data model, and interface, in that order. Requirements and optimizations are not fields. A candidate who states a requirement or raises an optimization is credited in the section where it appears. The server is a black box.

Three stacked fields, in this order:

| Section | RADIO step | What the candidate writes |
| --- | --- | --- |
| UI components | Architecture | Each component, what it is responsible for, how they nest, where state lives, and whether computation (filtering) is on the client or the server. |
| Data model | Data model | Each entity or field with its type, its source (server-originated, client-persisted, or ephemeral), and the component that owns it. |
| API | Interface | Component props grouped as data, callbacks, configuration, and render slots, plus any server request: method, path, parameters, and response. |

Hints sit under each label and are linked with `aria-describedby`. They say what to cover, not what the answer is. A filled-in template becomes a fake right answer.

Fields are plain multiline text, monospace, spellcheck off. People will paste TypeScript sketches and short prose. This is not the code editor: nothing is compiled, formatted, or checked.

**Submit** stays disabled until all three fields contain non-whitespace text. Submit sends the three texts for placement. It does not reveal the example answers, and it does not rewrite the draft.

**Placement** renders under the fields after submit. The headline is one overall level, for example "This reads as a mid-level answer." Under it, a level for each section. The overall level is the lowest section level, not an average rounded up. A short reason cites what they wrote, then one note on what would move the write-up up. The placement never includes the example write-ups.

Copy on this page never says correct, incorrect, pass, fail, or solved.

### See answer

**See answer** is visible from the start and disabled until the first completed submit. The disabled hint is "Submit your answer to see an example."

After submit, a click reveals the junior, mid, and senior examples. Submit itself, the placement, and a reload do not open them. The example markup is not in the page until that click; the client fetches it then. Closing **See answer** removes the examples again. The draft stays as the candidate wrote it.

While the examples are open, a line above the level switcher reads:

> Example answers at three levels. A different split can be just as good.

The switcher is Junior, Mid, Senior. Junior is selected the first time. The choice is remembered for that prompt on this browser. Switching levels does not touch the draft.

Each level shows the three sections in the same order, read-only, then a short note titled **What this level leaves open**. That note is the next rung of the ladder.

Editing a field after a placement marks the result stale: "Submit again to update your level." **See answer** stays available. The examples close, and they stay hidden until the candidate clicks **See answer** again. A later edit does not lock the control.

If AI review is off, or the request fails, the submit still counts. **See answer** becomes available. The placement says the level could not be placed, and offers a retry. A retry that succeeds replaces that message with the level.

### The image

One inline SVG of the primary state, plus a strip of five smaller frames.

Primary state for autocomplete: a field labeled City, the text `san`, and an open list. The rows are San Francisco (highlighted), San Diego, Santa Monica, Santiago.

The strip:

| Frame | What it shows |
| --- | --- |
| Empty | Placeholder "Search cities", list closed |
| Typing | The primary state, smaller |
| Selected | The field reads "San Francisco", list closed |
| No matches | The field reads "zzz", the list says "No cities found" |
| Loading | The field reads "san", the list says "Searching…" |

Draw the SVGs with the site's colors (`currentColor`, the existing border and surface tokens) so light and dark both work. Alt text describes the picture ("A city field containing san, with a menu of matching cities and San Francisco highlighted"). It does not name components or props.

The image is the interview whiteboard. It is not a live demo of a reference implementation. Building the real autocomplete is out of scope.

### Writing and progress

Drafts live in `localStorage` under `rip:design:${id}`, separate from `rip:code:` and `rip:progress:` so the coding progress helpers never see them.

```ts
type DesignLevel = "junior" | "mid" | "senior";

type DesignAssessment = {
  overall: DesignLevel;
  sections: Record<"ui" | "api" | "data", DesignLevel>;
  summary: string;
  moveUp: string;
  /** The field text this placement was computed from. */
  ui: string;
  api: string;
  data: string;
};

type DesignDraft = {
  ui: string;
  api: string;
  data: string;
  /** Set on any completed submit, including when placement fails. Unlocks See answer. */
  submittedAt?: number;
  assessment?: DesignAssessment;
  /** Level last selected in the examples. Absent until they open them. */
  solutionLevel?: DesignLevel;
  updatedAt: number;
};
```

Save on a short debounce, and flush on `pagehide`, same idea as the coding editor. An all-empty draft with no `submittedAt` and no `assessment` is stored as no entry.

The placement is stale when `assessment` is set and any field differs from the text stored on it. The index keeps showing the last placed level until the next submit.

Status, shown on the index and the home block:

| Status | When |
| --- | --- |
| Not started | No draft |
| Draft | Any field is non-empty, and they have not submitted |
| Junior, Mid, or Senior | The last placement succeeded |
| Submitted | They submitted, and the level could not be placed |

There is no Solved. Reset clears the three fields, `submittedAt`, `assessment`, and `solutionLevel`, and the index returns to Not started. **See answer** is disabled again.

### Where it appears

- Header nav, between Exercises and Blog: **System design** → `/system-design`.
- Home page: a block under the coding topics, not a thirteenth card in that grid. Title, one sentence, and the prompt list with the status above.
- Index page `/system-design`: the same list, with room for the later prompts. Autocomplete is the only one at launch.
- Sitemap: both routes.

Events, separate from `exercise_open` / `show_solution`:

| Event | When |
| --- | --- |
| `design_open` | Prompt page opens. Props: `prompt_id`. |
| `design_submit` | A submit finishes. Props: `prompt_id`, `level` (`junior`, `mid`, `senior`, or `unavailable`). |
| `design_solution_open` | **See answer** reveals the examples. Props: `prompt_id`, `level`. Fire again when they switch level while the examples are open. |

## The level ladder

Authors use this for every prompt. The reviewer uses the same ladder as the rubric. Readers meet it first as their placement. They meet the example answers and the "leaves open" notes only after they click **See answer**.

The overall level is the lowest of the three section levels. A senior-shaped API with a junior data model is junior overall.

The full rubric, per section, lives in `ladder` in `src/lib/design-review.ts`. In short:

- **Junior.** Names the pieces and the obvious state. Does not say what each piece is responsible for, where data comes from, or how props differ in purpose.
- **Mid.** Components have stated responsibilities. Each field has a type, a source, and an owner. Props are grouped by purpose, and a fetched list has a request with parameters and a response.
- **Senior.** Behavior is split from presentation and data access from the view. Request state is tied to the query that produced it, with a rule for stale responses. The API is generic, has render slots, and its server contract paginates and handles aborts. Says what they would take from an existing primitive instead of rebuilding.

## Autocomplete

Brief, figure, and section hints: `src/system-design/prompts/autocomplete.ts`. Example answers at all three levels: `src/system-design/prompts/autocomplete-examples.ts`. They are written to the ladder above, in the order UI components, Data model, API, and each ends with a note on what that level leaves open. They are the source of truth, so this document does not repeat them.

## Placement

`POST /api/system-design-review` places a write-up. It uses the same AI Gateway setup as coding review: `isAiConfigured()` and `REVIEW_MODEL` in `src/lib/review/ai.ts`. It does not reuse `POST /api/review`, whose body is code and check results.

The model sees the brief, the level ladder, and the junior, mid, and senior examples for that prompt. The prompt tells it not to quote those examples. The response is only the placement:

```ts
interface DesignReviewRequest {
  promptId: string;
  ui: string;
  api: string;
  data: string;
}

interface DesignReviewResponse {
  overall: DesignLevel;
  sections: Record<DesignSectionId, DesignLevel>;
  /** Why this write-up sits at `overall`, citing what they wrote. */
  summary: string;
  /** What would move the write-up up one level. */
  moveUp: string;
}
```

The server checks that `overall` is the lowest of `sections`. If the model returns a higher overall, the route lowers it before responding. Empty or whitespace-only fields are rejected with 400; the client also keeps Submit disabled in that case.

When AI review is not configured, the route responds 503, as `POST /api/review` does. The client still records `submittedAt`, unlocks **See answer**, and shows that the level could not be placed.

## Content shape

Prompt metadata ships to the client. Example answers stay on the server. The page does not include them, and they do not go through `/api/solution/[id]`.

`GET /api/system-design-example/[id]` returns the three example levels. The client calls it only from a **See answer** click, after `submittedAt` is set. Until that response arrives, the examples are not in the page.

```ts
type DesignLevel = "junior" | "mid" | "senior";

type DesignSectionId = "ui" | "api" | "data";

interface DesignSection {
  id: DesignSectionId;
  title: "UI components" | "API" | "Data model";
  hint: string;
}

interface DesignLevelAnswer {
  ui: string;
  api: string;
  data: string;
  /** The "What this level leaves open" note. */
  leavesOpen: string;
}

interface DesignPrompt {
  id: string;
  title: string;
  /** One line on the index and the home block. */
  summary: string;
  /** The brief under the title. */
  brief: string;
  /** Primary figure plus the state strip, as inline SVG components. */
  figure: "autocomplete";
  sections: [DesignSection, DesignSection, DesignSection];
}

/** Server only. The page payload is `DesignPrompt`, without `solution`. */
interface DesignPromptWithExamples extends DesignPrompt {
  solution: Record<DesignLevel, DesignLevelAnswer>;
}
```

Likely home for this, mirroring `src/exercises`:

- `src/system-design/types.ts`
- `src/system-design/prompts/autocomplete.ts`
- `src/system-design/index.ts` exports the list and `getDesignPrompt`
- `src/app/system-design/page.tsx`
- `src/app/system-design/[id]/page.tsx`
- `src/app/api/system-design-review/route.ts` places a write-up
- `src/app/api/system-design-example/[id]/route.ts` returns the examples for **See answer**
- `src/components/system-design/` for the workspace, the figure, and the example panel

Answer text supports the same light markdown the coding explanations already render (paragraphs, `code`, fenced blocks).

## Later prompts

Same page, same three sections, same three levels. Do not build these in the first slice. When one is added, it needs its own figure, brief, and six answer blocks (three levels × three sections) written to the ladder above.

| Id | Widget | How it differs from autocomplete |
| --- | --- | --- |
| `select` | Select | No free text. The closed field shows the selected label. The interview is trigger, list, and value, not query versus selection. |
| `modal` | Modal dialog | Focus trap, scroll lock, title and description, who owns open. |
| `tabs` | Tabs | Roving tabindex, panel mounting, controlled selected id. |
| `toast` | Toast | A queue outside the React tree that happened to call it. Timeouts and pause-on-hover. |
| `date-picker` | Date picker | A calendar grid plus an input. Keyboard movement is a grid, not a list. |
| `command-palette` | Command palette | Nested groups, recent items, and a selection that runs an action instead of filling a field. |

## Out of scope

- Pass or fail, checkmarks, or the words correct and incorrect. The result of a submit is a level.
- A code editor, preview iframe, or tests against the candidate's text.
- Putting the example answers on the initial page, or opening them on submit, on the placement, or on reload.
- Quoting the example answers inside the placement.
- Mixing this status into the home "solved" count.
- Implementing autocomplete (or any later widget) as a real component library in the app.
- Multi-select, creatable options, and grouped lists as their own prompts. They stay inside the senior note until a later prompt is worth it.

## Acceptance

- `/system-design` lists Autocomplete and links to `/system-design/autocomplete`. The header and the home block do the same.
- The prompt page shows the brief, the city figure, the five state frames, and the three empty fields.
- Submit is disabled while any field is empty or whitespace. It enables once all three have text.
- After a successful submit, the placement shows an overall level and a level for UI components, Data model, and API. The overall level is the lowest of the three. The placement does not contain the example answers.
- **See answer** is disabled before the first submit. The examples are not in the page until the candidate clicks it. A reload does not reopen them. Closing it hides them again.
- Editing a field after a placement shows "Submit again to update your level" and hides the examples until the next **See answer** click.
- When AI review is off, or the request fails, the submit still unlocks **See answer**, and the placement says the level could not be placed.
- Opening the examples or switching level does not change the draft text. The review does not rewrite it either.
- Typing in any field survives a reload. Reset clears the draft and the placement, and the index returns to Not started.
- The opened examples show junior first, then mid, then senior, each with UI components, Data model, API, and "What this level leaves open".
- The page does not say correct, incorrect, pass, fail, or solved.
- A coding exercise still reports its own status. Opening or submitting a design prompt does not change it.
- Light and dark both render the figure with readable text and a visible highlight.
- The figure's alt text is present and does not list component names.
- Sitemap includes `/system-design` and `/system-design/autocomplete`.
