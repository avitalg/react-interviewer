import "server-only";
import type { DesignLevel, DesignLevelAnswer } from "@/system-design/types";

export const autocompleteExamples: Record<DesignLevel, DesignLevelAnswer> = {
  junior: {
    ui: `- \`Autocomplete\` is the whole widget. It renders the label, the text input, and the dropdown, and it owns the typed text, whether the list is open, and the chosen value.
- Each row is an \`<li>\` inside it. A separate \`Option\` is only worth it if a row grows past plain text.

The city list is already loaded and passed in, so filtering happens on the client. The server is a black box here, and one component needs no store.`,
    data: `- \`options\`: \`string[]\`. Server-originated, loaded by the parent and passed down.
- \`query\`: \`string\`. Client-originated, ephemeral. Owned by \`Autocomplete\`.
- \`isOpen\`: \`boolean\`. Client-originated, ephemeral. Owned by \`Autocomplete\`.
- \`selected\`: \`string | null\`. Client-originated. Persisted only if the parent saves it with a form.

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
      'Strings fall over once an option needs an id, a disabled flag, or a label that differs from the value, and nothing separates server data from client data beyond a comment. The typed text and the selection are easy to tangle: after choosing San Francisco, is `query` the label or still `"san"`? Keyboard highlight, empty, and loading are not in this answer. A follow-up is usually "the list has 40,000 cities, where does it come from?"',
  },
  mid: {
    ui: `- \`Autocomplete\` coordinates open, highlight, and the selected value, and composes the pieces below.
- \`AutocompleteInput\` is the text field and reports what the user typed.
- \`AutocompleteList\` is the popup. It shows the options, a loading row, or "No cities found".
- \`AutocompleteOption\` is one row and knows whether it is highlighted.

The parent owns the input text and the selected id, because the field is part of its form. Open and highlight are view-local and stay inside \`Autocomplete\`. Filtering happens on the server: a full city list is too big to ship, so each keystroke asks for matches.

The input is a \`combobox\`, the popup is a \`listbox\`, each row is an \`option\`. ArrowUp and ArrowDown move the highlight, Enter selects, Escape closes.`,
    data: `- \`City\`: \`{ id: string; name: string; disabled?: boolean }\`. Server-originated, returned by the search request, held by \`Autocomplete\` while the list is shown.
- \`inputValue\`: \`string\`. Client-originated, ephemeral. Owned by the parent so it can reset the field.
- \`selectedId\`: \`string | null\`. Client-originated. Owned by the parent and persisted when the form is submitted.
- \`isOpen\`: \`boolean\`. Client-originated, ephemeral. \`Autocomplete\`.
- \`highlightedIndex\`: \`number\`, into the visible options, or \`-1\`. Client-originated, ephemeral. \`AutocompleteList\`.

The text in the field and the selection are different data: while the field says \`san\`, nothing is selected. The visible list is the last response, not a copy filtered in state.`,
    api: `\`\`\`ts
type AutocompleteProps = {
  // data
  label: string;
  options: City[];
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

Server request:

\`\`\`
GET /cities?q=san&limit=10
{ "results": [{ "id": "sf", "name": "San Francisco" }] }
\`\`\``,
    leavesOpen:
      "An index goes stale when a new result set arrives, and nothing says what happens when an older response lands last. A senior follow-up is where that fetching and caching lives, how the next page is requested, and where the popup renders if a parent has `overflow: hidden`. Another is a list of thousands of cities.",
  },
  senior: {
    ui: `Behavior and markup are split, and so are the view and the data.

- A headless hook or context (\`useCombobox\`) owns the state machine: open, highlight, select, typeahead. The visual pieces read from it.
- \`Autocomplete\` provides that context. \`AutocompleteInput\`, \`AutocompleteList\`, and \`AutocompleteOption\` render from it.
- \`AutocompleteList\` renders in a portal, anchored to the input, and flips above the field when there is no room below. A long list virtualizes rows.
- \`AutocompleteEmpty\`, \`AutocompleteLoading\`, and \`AutocompleteGroup\` are slots for the states and a section label such as "Popular".
- A data access layer (a query hook such as \`useCitySearch\`) fetches, debounces, caches by query, and aborts. The view never calls \`fetch\`.

No global store is needed: the state belongs to the widget, and the parent only owns value and input text. The keyboard and ARIA behavior should come from an existing combobox primitive. The work worth showing is the visual layer and the async contract.`,
    data: `- \`City\`: \`{ id: string; name: string }\`. Server-originated. Lives in the data access layer's cache, keyed by the normalized query.
- \`RequestState\`: \`idle | loading | success | error\`, each tied to the \`query\` that produced it. Server-derived. Owned by the data access layer.
- \`inputValue\`: \`string\`. Client-originated, ephemeral. Controlled by the parent, with an uncontrolled default.
- \`selectedValue\`: \`string | null\`. Client-originated. Controlled by the parent. Persisted by the parent's form.
- \`open\`: \`boolean\`. Client-originated, ephemeral. Controllable, because a parent may need to close it.
- \`highlightedValue\`: \`string | null\`. Client-originated, ephemeral. An id, not an index, so it does not depend on which rows are mounted.

A response whose \`query\` is not the current \`inputValue\` is ignored, or its request is aborted in the effect cleanup. Choosing an option sets \`selectedValue\`, copies the label into \`inputValue\`, closes the list, and does not start a fetch. Client-provided \`options\` stay props and are not copied into state.`,
    api: `\`\`\`ts
type AutocompleteProps<T> = {
  // data
  options: T[];
  value: string | null;
  inputValue: string;
  // callbacks
  onChange: (value: string | null, option: T | null) => void;
  onInputChange: (value: string) => void;
  onOpenChange?: (open: boolean) => void;
  // configuration
  open?: boolean;
  loading?: boolean;
  getOptionLabel: (option: T) => string;
  getOptionValue: (option: T) => string;
  getOptionDisabled?: (option: T) => boolean;
  filterOptions?: (options: T[], query: string) => T[];
  name?: string;
  // presentation and slots
  className?: string;
  renderOption?: (option: T, state: { highlighted: boolean; selected: boolean }) => ReactNode;
};
\`\`\`

\`onInputChange\` means the user typed. Writing the chosen label back into the field is a different path, so a parent that fetches on input does not refetch on select. Pass \`filterOptions\` when the component filters a client list, and omit it when the server already filtered. \`defaultValue\` and \`defaultInputValue\` cover a simple form. \`renderOption\` is the extension point for a row that is more than a label.

Server request:

\`\`\`
GET /cities?q=san&limit=10&cursor=abc
{ "pagination": { "next_cursor": "def" }, "results": [{ "id": "sf", "name": "San Francisco" }] }
\`\`\`

The query hook passes an \`AbortSignal\`, so typing another character cancels the one before it. The next page loads when the highlight nears the end of the list.`,
    leavesOpen:
      "Multi-select, creating a new option, and grouped virtualization are the product follow-ups. Each one is a change to the data model rather than a new component from scratch. The next question to expect is offline or recent searches, which touches only the data access layer.",
  },
};

const examplesById: Record<string, Record<DesignLevel, DesignLevelAnswer>> = {
  autocomplete: autocompleteExamples,
};

export function getDesignExamples(id: string): Record<DesignLevel, DesignLevelAnswer> | undefined {
  return examplesById[id];
}
