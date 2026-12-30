import { expect, type Page } from "@playwright/test";

export const editor = (page: Page) => page.getByRole("textbox", { name: "Code editor" });

/** Replaces the editor content. CodeMirror ignores `fill`, so select all and insert text. */
export async function setCode(page: Page, code: string) {
  const content = editor(page);
  await content.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(code);
  await expect(content).toContainText(code.split("\n")[0].trim().slice(0, 20));
}

export async function referenceSolution(page: Page, id: string): Promise<string> {
  const response = await page.request.get(`/api/solution/${id}`);
  expect(response.ok()).toBe(true);
  return (await response.json()).solution as string;
}

export const previewFrame = (page: Page) => page.frameLocator('iframe[title="Live preview"]').last();

/** Logged-out submits open a save-progress invite; close it so later clicks can reach the page. */
export async function dismissSaveProgressPrompt(page: Page) {
  const dialog = page.getByRole("dialog", { name: "Save your progress" });
  await expect(dialog).toBeVisible({ timeout: 30_000 });
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
}
