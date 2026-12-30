import { expect, test } from "@playwright/test";

test("a long task scrolls inside its panel on a short desktop screen", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/exercise/cond-login");
  const task = page.getByRole("region", { name: "Task details" });
  await expect(task).toBeVisible();

  // Scroll the way a user does. Scripted scrolling also moves `overflow: hidden` boxes, which would hide clipping.
  const lastRequirement = task.getByRole("listitem").last();
  await expect(lastRequirement, "the task should be too long to fit here").not.toBeInViewport({ ratio: 1 });
  await task.hover();
  await page.mouse.wheel(0, 3000);
  await expect(lastRequirement).toBeInViewport({ ratio: 1 });

  const taskBox = await page.locator("details", { has: task }).boundingBox();
  const nextBox = await page.getByRole("region", { name: "Suggested next exercises" }).boundingBox();
  expect(taskBox!.height, "the task gets more room than the suggestions").toBeGreaterThan(nextBox!.height);

  // The panel can still be collapsed.
  await page.locator("summary", { hasText: "Task" }).click();
  await expect(task).toBeHidden();
});
