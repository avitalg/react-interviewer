import { expect, test } from "@playwright/test";
import { allExercises } from "../src/exercises/all";
import { requiresAccount } from "../src/lib/access";
import { dismissSaveProgressPrompt, editor, referenceSolution, setCode } from "./helpers";

/**
 * Submits the reference solution and the starter code of EVERY open exercise through the real UI
 * (real CodeMirror, real sandbox iframe, real Babel) and checks what the user sees.
 * Exercises that need an account can't be opened here; `tests/exercises.test.ts` runs their checks.
 */
for (const exercise of allExercises) {
  if (requiresAccount(exercise)) {
    test(`${exercise.id}: asks a logged-out visitor for an account`, async ({ page }) => {
      await page.goto(`/exercise/${exercise.id}`);
      await expect(page.getByRole("heading", { level: 1, name: exercise.title })).toBeVisible();
      await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Submit" })).toHaveCount(0);
      expect((await page.request.get(`/api/solution/${exercise.id}`)).status()).toBe(401);
    });
    continue;
  }

  test(`${exercise.id}: starter fails, reference passes, progress sticks`, async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    await page.goto(`/exercise/${exercise.id}`);
    await expect(page.getByRole("heading", { level: 1, name: exercise.title })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Solution/ })).toContainText("locked");

    // 1. The untouched starter must not pass, and submitting still unlocks the solution.
    await page.getByRole("button", { name: "Submit" }).click();
    const feedback = page.getByRole("tab", { name: /Feedback/ });
    await expect(feedback).toContainText(/Not yet|Partially correct/, { timeout: 45_000 });
    await expect(feedback).not.toContainText(/Pass$/);
    await expect(page.getByRole("tab", { name: /Solution/ })).not.toContainText("locked");
    await dismissSaveProgressPrompt(page);

    // 2. The reference solution passes and the exercise becomes Solved.
    await setCode(page, await referenceSolution(page, exercise.id));
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(feedback).toContainText("Pass", { timeout: 45_000 });
    await expect(page.getByTestId("output").getByRole("alert")).toHaveCount(0);
    await expect(page.getByText("Solved", { exact: true }).first()).toBeVisible();
    await dismissSaveProgressPrompt(page);

    // 3. Submitting a failing attempt later never un-solves it.
    await page.getByRole("button", { name: "Reset to starter code" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Reset/ }).click();
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(feedback).toContainText(/Not yet|Partially correct/, { timeout: 45_000 });
    await expect(page.getByText("Solved", { exact: true }).first()).toBeVisible();

    // 4. Progress survives a reload.
    await page.reload();
    await expect(page.getByText("Solved", { exact: true }).first()).toBeVisible();
    await expect(editor(page)).toBeVisible();

    expect(pageErrors, `uncaught errors on the page:\n${pageErrors.join("\n")}`).toEqual([]);
  });
}
