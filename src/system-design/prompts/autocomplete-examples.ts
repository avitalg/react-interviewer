import "server-only";
import type { DesignLevel, DesignLevelAnswer } from "@/system-design/types";

export const autocompleteExamples: Record<DesignLevel, DesignLevelAnswer> = {
  junior: {
    ui: `- \`Autocomplete\` is the whole widget. It renders the label, the text input, and the dropdown. It owns the typed text and whether the list is open. The chosen value belongs to the parent, which passes it in and hears about changes.
- Each row is an \`<li>\` inside it. A separate \`Option\` is only worth it if a row grows past plain text.

The list of options is already loaded and passed in. The picture shows cities, but the component only sees strings, so filtering happens on the client. The server is a black box here, and one component needs no store.`,
    data: `- \`options\`: \`string[]\`. Server-originated. Owner: the parent, which loads it and passes it down.
- \`value\`: \`string | null\`, the chosen option. Client-originated. Owner: the parent, and it is persisted only if the parent saves it with a form.
- \`query\`: \`string\`, the typed text. Client-originated, ephemeral. Owner: \`Autocomplete\`.
- \`isOpen\`: \`boolean\`. Client-originated, ephemeral. Owner: \`Autocomplete\`.

The visible rows are derived: \`options.filter((option) => option.toLowerCase().includes(query.toLowerCase()))\`. They are not stored.`,
    api: `\`\`\`ts
type AutocompleteProps = {
  // data
  label: string;
  options: string[];
  value: string | null;
  // callback
  onChange: (value: string | null) => void;
  // configuration
  placeholder?: string;
};
\`\`\`

There is no network request. \`options\` is the full list and \`onChange\` fires when a row is chosen.`,
    leavesOpen:
      'Strings fall over once an option needs an id or a label that differs from the value, and that is the first thing that stops this serving users or products as well as cities. The typed text and the selection are easy to tangle: after choosing San Francisco, is `query` the label or still `"san"`? Keyboard highlight, empty, and loading are not in this answer, and neither is where the list comes from. A follow-up is usually "the list has 40,000 entries, where does it come from?"',
  },
  mid: {
    ui: `- \`Autocomplete\` coordinates open, highlight, and selection, and composes the pieces below.
- \`AutocompleteInput\` is the text field and reports what the user typed.
- \`AutocompleteList\` is the popup. It shows the options, a loading row, or "No results".
- \`AutocompleteOption\` is one row and knows whether it is highlighted.

The parent owns the input text, the selected id, and the fetching, because the field is part of its form. Open and highlight are view-local and stay inside \`Autocomplete\`. Filtering happens on the server: a full list is too big to ship, so the parent asks for matches as the user types, debounced.

The widget knows nothing about cities. It renders whatever \`Option\` objects it is given, so a user picker or a tag field reuses it unchanged.

The input is a \`combobox\`, the popup is a \`listbox\`, each row is an \`option\`. ArrowUp and ArrowDown move the highlight, Enter selects, Escape closes.`,
    data: `- \`Option\`: \`{ id: string; label: string }\`. Server-originated. Owner: the parent, which holds the latest response and passes it down as \`options\`. The widget knows only this shape, so cities, users, and tags all fit.
- \`inputValue\`: \`string\`. Client-originated, ephemeral. Owner: the parent, so it can reset the field.
- \`selectedId\`: \`string | null\`. Client-originated. Owner: the parent, and it is persisted when the form is submitted.
- \`isOpen\`: \`boolean\`. Client-originated, ephemeral. Owner: \`Autocomplete\`.
- \`highlightedIndex\`: \`number\`, into the visible options, or \`-1\`. Client-originated, ephemeral. Owner: \`Autocomplete\`.

The text in the field and the selection are different data: while the field says \`san\`, nothing is selected. The visible list is the last response, not a copy filtered in state.`,
    api: `\`\`\`ts
type Option = { id: string; label: string };

type AutocompleteProps = {
  // data
  label: string;
  options: Option[];
  value: string | null;
  inputValue: string;
  // callbacks
  onChange: (id: string | null) => void;
  onInputChange: (value: string) => void;
  // configuration
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
};
\`\`\`

\`loading\` replaces the rows with a loading row so a slow list is not shown as if it were the answer. The parent fetches on \`onInputChange\`.

Server request. The path depends on the resource, and the widget never sees it:

\`\`\`
GET /{resource}?q=san&limit=10      e.g. /cities, /users
{ "results": [{ "id": "sf", "label": "San Francisco" }] }
\`\`\``,
    leavesOpen:
      "Nothing says what happens when an older response lands after a newer one, the index can point at the wrong row when a new result set arrives, and there is no error state. Every consumer also repeats the same fetch, debounce, and loading code. A senior follow-up is where that lives so the widget stays reusable, how the next page is requested, and where the popup renders if a parent has `overflow: hidden`.",
  },
  senior: {
    ui: `Behavior, presentation, and data are three separate concerns, and none of them knows what kind of thing is being searched.

- A headless hook, \`useCombobox\`, owns the state machine: open, highlight, select, typeahead. Visual pieces read from it.
- \`Autocomplete<T>\` is the generic, controlled component built on it: \`AutocompleteInput\`, \`AutocompleteList\`, \`AutocompleteOption\`, plus slots for \`AutocompleteEmpty\`, \`AutocompleteLoading\`, and a group label. It does not fetch.
- \`useAsyncOptions<T>(loadOptions)\` is the data access layer, and it is generic too. It takes a \`loadOptions(query, { signal, cursor })\` function, then debounces, caches by resource and query, aborts, and pages. It returns \`{ options, loading, error, loadMore }\`.
- A consumer is a few lines that bind the two. A city field passes a \`loadOptions\` for \`/cities\`, a user picker passes one for \`/users\`. A new source of options is a new function, not a change to the widget.
- \`AutocompleteList\` renders in a portal, anchored to the input, and flips above it when there is no room below. A long list virtualizes rows.

No global store is needed: the state belongs to the widget, and the parent owns value and input text. Keyboard and ARIA behavior should come from an existing combobox primitive. DOM focus stays in the input, the highlighted row is exposed with \`aria-activedescendant\`, and the input ignores Enter while an IME composition is active. The work worth showing is the visual layer and the async contract, and that neither mentions a city.`,
    data: `- \`T\`: the option type, for example \`{ id: string; label: string }\`. Server-originated. Owner: the data access layer's cache, keyed by resource and normalized query.
- \`RequestState\`: \`idle | loading | success | error\`, each tied to the \`query\` that produced it. Server-derived. Owner: \`useAsyncOptions\`.
- \`inputValue\`: \`string\`. Client-originated, ephemeral. Owner: the parent, with an uncontrolled default.
- \`value\`: the selected \`T\`, or \`null\`. Client-originated. Owner: the parent, which persists it with its form. It is the option itself, not just an id, so the field can still show its label after a new result set no longer contains it.
- \`open\`: \`boolean\`. Client-originated, ephemeral. Owner: \`useCombobox\`, controllable because a parent may need to close it.
- \`highlightedValue\`: \`string | null\`. Client-originated, ephemeral. Owner: \`useCombobox\`. An id, not an index, so it does not depend on which rows are mounted.

A response whose \`query\` is not the current \`inputValue\` is ignored, or its request is aborted in the effect cleanup. Choosing an option sets \`value\`, copies the label into \`inputValue\`, closes the list, and does not start a fetch. Options passed in by a parent stay props and are not copied into state.`,
    api: `\`\`\`ts
type AutocompleteProps<T> = {
  // data
  label: string;
  options: T[];
  value: T | null;
  inputValue: string;
  // callbacks
  onChange: (value: T | null) => void;
  onInputChange: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
  // configuration
  open?: boolean;
  loading?: boolean;
  error?: string;
  getOptionLabel: (option: T) => string;
  getOptionValue: (option: T) => string;
  getOptionDisabled?: (option: T) => boolean;
  filterOptions?: (options: T[], query: string) => T[];
  name?: string;
  // presentation and slots
  className?: string;
  renderOption?: (option: T, state: { highlighted: boolean; selected: boolean }) => ReactNode;
};

type LoadOptions<T> = (
  query: string,
  context: { signal: AbortSignal; cursor?: string },
) => Promise<{ results: T[]; nextCursor?: string }>;
\`\`\`

\`getOptionLabel\` and \`getOptionValue\` are what keep the widget free of any one data type. \`getOptionValue\` also gives each option a stable identity for keys, highlight, and the submitted form value. \`onInputChange\` means the user typed. Writing the chosen label back into the field is a different path, so a parent that fetches on input does not refetch on select. Pass \`filterOptions\` for a client-side list and omit it when the server already filtered. \`defaultValue\` and \`defaultInputValue\` cover an uncontrolled form. \`renderOption\` is the extension point for a row that is more than a label, such as an avatar in a user picker.

Server request. Each consumer maps its endpoint to \`LoadOptions<T>\`:

\`\`\`
GET /{resource}?q=san&limit=10             first page
GET /{resource}?q=san&limit=10&cursor=c1   next page
{ "pagination": { "next_cursor": "c2" }, "results": [{ "id": "sf", "label": "San Francisco" }] }
\`\`\`

\`useAsyncOptions\` debounces the input and passes an \`AbortSignal\`, so typing another character cancels the request before it. The next page loads when the list scrolls near its end or the highlight reaches the last row.`,
    leavesOpen:
      "Multi-select, creating a new option, and grouped virtualization are the product follow-ups. Each one is a change to the data model rather than a new component from scratch. The next question to expect is recent searches or offline results, which touch only the data access layer.",
  },
};

const examplesById: Record<string, Record<DesignLevel, DesignLevelAnswer>> = {
  autocomplete: autocompleteExamples,
};

export function getDesignExamples(id: string): Record<DesignLevel, DesignLevelAnswer> | undefined {
  return examplesById[id];
}
