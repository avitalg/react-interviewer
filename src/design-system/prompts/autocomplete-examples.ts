import "server-only";
import type { DesignLevel, DesignLevelAnswer } from "@/design-system/types";

export const autocompleteExamples: Record<DesignLevel, DesignLevelAnswer> = {
  junior: {
    ui: `- \`Autocomplete\` renders the label, the text input, and the dropdown.
- Each row can be an \`<li>\` inside that component. A separate \`Option\` is only worth it if the row grows past plain text.

The dropdown is rendered only while it is open.`,
    api: `\`\`\`ts
type AutocompleteProps = {
  label: string;
  placeholder?: string;
  options: string[];
  value: string | null;
  onChange: (value: string | null) => void;
};
\`\`\`

\`options\` is the full list. The component keeps the typed text and filters internally. \`value\` is the chosen string, or \`null\`.`,
    data: `\`\`\`ts
type AutocompleteState = {
  query: string;
  isOpen: boolean;
  selected: string | null;
};
\`\`\`

The visible rows are derived: \`options.filter((option) => option.toLowerCase().includes(query.toLowerCase()))\`. They are not stored.`,
    leavesOpen:
      'Strings fall over once an option needs an id, a disabled flag, or a label that differs from the value. The typed text and the selection are easy to tangle: after choosing San Francisco, is `query` the label or still `"san"`? Keyboard highlight, empty, and loading are not in this answer. A follow-up is usually "the user arrowed down and pressed Enter."',
  },
  mid: {
    ui: `- \`Autocomplete\` owns open, highlight, and filtering, and composes the pieces below.
- \`AutocompleteInput\` is the text field.
- \`AutocompleteList\` is the popup. It shows options, or a loading row, or "No cities found".
- \`AutocompleteOption\` is one row and knows whether it is highlighted.

The input is a \`combobox\`, the popup is a \`listbox\`, each row is an \`option\`. ArrowUp and ArrowDown move the highlight, Enter selects, Escape closes. Disabled rows stay visible and are skipped by the highlight.`,
    api: `\`\`\`ts
type Option = { id: string; label: string; disabled?: boolean };

type AutocompleteProps = {
  label: string;
  options: Option[];
  value: string | null;
  onChange: (id: string | null) => void;
  inputValue: string;
  onInputChange: (value: string) => void;
  loading?: boolean;
  disabled?: boolean;
  placeholder?: string;
};
\`\`\`

The parent owns the selected id and the input text, because they differ: while the field says \`san\`, nothing is selected yet; after a choice, the field shows the label. \`loading\` replaces the filtered rows with a loading row so a slow list is not shown as if it were the answer.`,
    data: `\`\`\`ts
type AutocompleteState = {
  inputValue: string;
  selectedId: string | null;
  isOpen: boolean;
  highlightedIndex: number; // into the visible options, or -1
};
\`\`\`

The filtered list is derived from \`options\` and \`inputValue\`. \`highlightedIndex\` resets to \`0\` when the query or the visible list changes.`,
    leavesOpen:
      "An index goes stale when a new result set arrives. A senior follow-up is an async search: who fetches, what happens when an older response lands last, and where the popup renders if a parent has `overflow: hidden`. Another is a list of thousands of cities.",
  },
  senior: {
    ui: `Behavior and markup are split. A headless hook or context owns the state machine (open, highlight, select, typeahead). The visual pieces read from it:

- \`Autocomplete\` provides that context.
- \`AutocompleteInput\`, \`AutocompleteList\`, \`AutocompleteOption\`.
- \`AutocompleteList\` renders in a portal, anchored to the input, and flips above the field when there is no room below.
- \`AutocompleteEmpty\`, \`AutocompleteLoading\`, and \`AutocompleteGroup\` for a section label such as "Popular".
- A long list virtualizes rows. The highlight is an option id, so it does not depend on which DOM nodes are mounted.`,
    api: `\`\`\`ts
type AutocompleteProps<T> = {
  options: T[];
  getOptionLabel: (option: T) => string;
  getOptionValue: (option: T) => string;
  getOptionDisabled?: (option: T) => boolean;

  value: string | null;
  onChange: (value: string | null, option: T | null) => void;
  inputValue: string;
  onInputChange: (value: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;

  loading?: boolean;
  filterOptions?: (options: T[], query: string) => T[];

  renderOption?: (
    option: T,
    state: { highlighted: boolean; selected: boolean },
  ) => ReactNode;
  name?: string;
};
\`\`\`

\`defaultValue\` and \`defaultInputValue\` exist for a simple form, but the answer leads with the controlled shape. \`onInputChange\` fires when the user types. Writing the selected label back into the field is a different path, so a parent that fetches on input does not refetch on select.

Pass \`filterOptions\` when the component filters a client list. Omit it when the server already filtered: the rows in \`options\` are the rows to show. \`name\` submits the selected value with the form. \`renderOption\` is the extension point for a row that is more than a label.`,
    data: `\`\`\`ts
type RequestState<T> =
  | { status: "idle" }
  | { status: "loading"; query: string }
  | { status: "success"; query: string; options: T[] }
  | { status: "error"; query: string; message: string };

type AutocompleteState<T> = {
  inputValue: string;
  selectedValue: string | null;
  open: boolean;
  highlightedValue: string | null;
  request: RequestState<T>;
};
\`\`\`

Highlight is an id. A response whose \`query\` is not the current \`inputValue\` is ignored, or the request is aborted in an effect cleanup. Choosing an option sets \`selectedValue\`, copies the label into \`inputValue\`, closes the list, and does not start a fetch.

Client-provided \`options\` stay props. They are not copied into state. Async options live on \`request\`, so loading, error, and "these rows belong to this query" are one value.`,
    leavesOpen:
      "Say out loud that the keyboard and ARIA state machine should come from a combobox primitive, and that the design-system work is the visual layer plus this async contract. Rebuilding roving focus is how this interview runs out of time. Multi-select, creating a new option, and grouped virtualization are the product follow-ups, each one a change to the data model rather than a new component from scratch.",
  },
};

const examplesById: Record<string, Record<DesignLevel, DesignLevelAnswer>> = {
  autocomplete: autocompleteExamples,
};

export function getDesignExamples(id: string): Record<DesignLevel, DesignLevelAnswer> | undefined {
  return examplesById[id];
}
