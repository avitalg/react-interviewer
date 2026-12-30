import { expect, test } from "@playwright/test";

test("a long task scrolls inside its panel on a short desktop screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/exercise/cond-login");
  const task = page.getByRole("region", { name: "Task details" });
  await expect(task).toBeVisible();

  const { overflow, hiddenBelowPanel } = await task.evaluate((el) => ({
    overflow: el.scrollHeight - el.clientHeight,
    hiddenBelowPanel: el.getBoundingClientRect().bottom - el.closest("details")!.getBoundingClientRect().bottom,
  }));
  expect(hiddenBelowPanel, "task text clipped by the panel").toBeLessThanOrEqual(1);
  expect(overflow, "the task should be long enough to need scrolling here").toBeGreaterThan(0);

  const taskBox = await page.locator("details", { has: task }).boundingBox();
  const nextBox = await page.getByRole("region", { name: "Suggested next exercises" }).boundingBox();
  expect(taskBox!.height, "the task gets more room than the suggestions").toBeGreaterThan(nextBox!.height);

  // The panel can still be collapsed.
  await page.locator("summary", { hasText: "Task" }).click();
  await expect(task).toBeHidden();
});
