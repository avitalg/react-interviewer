import { autocompletePrompt } from "./prompts/autocomplete";
import type { DesignPrompt } from "./types";

export const designPrompts: DesignPrompt[] = [autocompletePrompt];

export function getDesignPrompt(id: string): DesignPrompt | undefined {
  return designPrompts.find((prompt) => prompt.id === id);
}
