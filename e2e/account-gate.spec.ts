import { expect, test } from "@playwright/test";

test("a Hard exercise asks for an account and an Easy exercise stays open", async ({ page }) => {
  await page.goto("/exercise/cond-modal");
  await expect(page.getByRole("heading", { level: 1, name: "Accessible modal" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Create an account" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Submit" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "About this React interview exercise" })).toBeVisible();

  const solution = await page.request.get("/api/solution/cond-modal");
  expect(solution.status()).toBe(401);

  await page.goto("/exercise/cond-login");
  await expect(page.getByRole("button", { name: "Submit" })).toBeVisible();
});

test("the home list marks Hard exercises", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /Accessible modal/ })).toHaveAccessibleName(
    /Sign in for free to open this Hard exercise/,
  );
  await expect(page.getByRole("link", { name: /Logged in \/ logged out/ })).not.toHaveAccessibleName(
    /Sign in for free to open this Hard exercise/,
  );
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
});
