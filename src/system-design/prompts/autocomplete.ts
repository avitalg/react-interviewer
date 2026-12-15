import type { DesignPrompt } from "@/system-design/types";

export const autocompletePrompt: DesignPrompt = {
  id: "autocomplete",
  title: "Autocomplete",
  summary: "Break an autocomplete into components, data, and props.",
  brief:
    "Design the autocomplete in the picture. Someone types, a list of matches opens, they move through it with the keyboard or the pointer, and choosing a row fills the field and closes the list. Work through it the way a front end design interview does: the components and what each is responsible for, then the data and who owns it, then the interfaces between the pieces. The picture shows cities, but design it as a reusable component: the same widget should serve users, products, or tags. Treat the server as a black box. There is no single correct design.",
  figure: "autocomplete",
  sections: [
    {
      id: "ui",
      title: "UI components",
      hint: "Name each component, what it is responsible for, and how they nest. Keep it reusable for any kind of option. Say where state lives and whether the filtering happens on the client or the server.",
    },
    {
      id: "data",
      title: "Data model",
      hint: "For each piece of data: its fields and types, whether it comes from the server or starts on the client, whether it is persisted or ephemeral, and which component owns it.",
    },
    {
      id: "api",
      title: "API",
      hint: "The props between components, grouped as data, callbacks, configuration, and render slots. Add any server request: method, path, parameters, and response.",
    },
  ],
};
