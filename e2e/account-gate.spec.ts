import { expect, test } from "@playwright/test";
import { editor, setCode } from "./helpers";

test("once an account is signed out, its draft is no longer shown", async ({ page }) => {
  await page.goto("/exercise/cond-login");
  await setCode(page, "// the previous person");
  await expect(page.getByText("saved locally")).toBeVisible();
  // Leave this browser as an account would after its session ended.
  await page.evaluate(() => localStorage.setItem("rip:account-user", "user_gone"));

  await page.reload();
  await expect(editor(page)).toContainText("export default");
  await expect(editor(page)).not.toContainText("the previous person");

  // Leaving the page must not write the old draft back.
  await page.reload();
  await expect(editor(page)).toContainText("export default");
  expect(await page.evaluate(() => localStorage.getItem("rip:code:cond-login"))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem("rip:stash:user_gone"))).toContain("the previous person");
});

test("a Hard exercise asks for an account and an Easy exercise stays open", async ({ page }) => {
  await page.goto("/exercise/cond-modal");
  await expect(page.getByRole("heading", { level: 1, name: "Accessible modal" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign up for free" })).toBeVisible();
  await expect(page.getByText("Write the solution in the editor above")).toHaveCount(0);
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
