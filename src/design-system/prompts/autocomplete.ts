import type { DesignPrompt } from "@/design-system/types";

export const autocompletePrompt: DesignPrompt = {
  id: "autocomplete",
  title: "Autocomplete",
  summary: "Break an autocomplete into components, props, and state.",
  brief:
    "Design the autocomplete in the picture. Someone types, a list of matches opens, they move through it with the keyboard or the pointer, and choosing a row fills the field and closes the list. Write the components, the props, and the data model. There is no single correct design.",
  figure: "autocomplete",
  sections: [
    {
      id: "ui",
      title: "UI components",
      hint: "Name the components and how they nest.",
    },
    {
      id: "api",
      title: "API",
      hint: "List the props. Say what is controlled.",
    },
    {
      id: "data",
      title: "Data model",
      hint: "Describe the types and the state that changes as the user types and selects.",
    },
  ],
};
