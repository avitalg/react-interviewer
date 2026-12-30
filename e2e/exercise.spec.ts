import { expect, test } from "@playwright/test";
import { dismissSaveProgressPrompt, editor, previewFrame, referenceSolution, setCode } from "./helpers";

const ID = "cond-login";
const URL = `/exercise/${ID}`;

test.describe("exercise page", () => {
  test("E2E-001: solving an exercise unlocks the solution and shows on the home page", async ({ page }) => {
    await page.goto(URL);
    await expect(page.getByRole("heading", { level: 1, name: "Logged in / logged out" })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Solution/ })).toContainText("locked");

    await setCode(page, await referenceSolution(page, ID));
    await page.getByRole("button", { name: "Submit" }).click();

    await expect(page.getByRole("tab", { name: /Feedback/ })).toContainText("Pass", { timeout: 30_000 });
    await expect(page.getByRole("tab", { name: /Solution/ })).not.toContainText("locked");
    await dismissSaveProgressPrompt(page);

    await page.getByRole("link", { name: "All exercises" }).click();
    await expect(page).toHaveURL("/");
    await expect(page.getByText(/^\/\d+ solved$/).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Logged in \/ logged out/ })).toBeVisible();
  });

  test("submitting gives keyboard focus back to the Submit button", async ({ page }) => {
    await page.goto(URL);
    const submit = page.getByRole("button", { name: "Submit" });
    await submit.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("tab", { name: /Feedback/ })).toContainText(/Not yet|Partially|Pass/, { timeout: 30_000 });
    await dismissSaveProgressPrompt(page);
    await expect(submit).toBeFocused();
  });

  test("a logged-out submit invites the visitor to save progress", async ({ page }) => {
    await page.goto(URL);
    await page.getByRole("button", { name: "Submit" }).click();
    const dialog = page.getByRole("dialog", { name: "Save your progress" });
    await expect(dialog).toBeVisible({ timeout: 30_000 });
    await expect(dialog.getByRole("link", { name: "Sign up for free" })).toHaveAttribute(
      "href",
      `/sign-up?redirect_url=${encodeURIComponent(URL)}`,
    );
    await expect(dialog.getByRole("link")).toHaveCount(1);
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("a wrong solution is 'Not yet' and the solution unlocks anyway", async ({ page }) => {
    await page.goto(URL);
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(page.getByRole("tab", { name: /Feedback/ })).toContainText(/Not yet|Partially/, { timeout: 30_000 });
    await expect(page.getByRole("tab", { name: /Solution/ })).not.toContainText("locked");
  });

  test("E2E-002: the live preview updates after typing stops", async ({ page }) => {
    await page.goto(URL);
    await setCode(page, `export default function App() { return <h1>Hello E2E</h1>; }`);
    await expect(page.getByRole("status").filter({ hasText: "Updating…" })).toBeVisible();
    await expect(previewFrame(page).getByRole("heading", { name: "Hello E2E" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("status").filter({ hasText: "Up to date" })).toBeVisible();
  });

  test("E2E-003: a syntax error shows line and column, then clears when fixed", async ({ page }) => {
    await page.goto(URL);
    await setCode(page, `export default function App() {\n  return <div>;\n}`);
    const alert = page.getByTestId("output").getByRole("alert");
    await expect(alert).toContainText("Syntax error", { timeout: 15_000 });
    await expect(alert).toContainText(/line 2/);
    await expect(page.getByRole("status").filter({ hasText: "Error" })).toBeVisible();

    await setCode(page, `export default function App() { return <p>fixed</p>; }`);
    await expect(previewFrame(page).getByText("fixed")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("output").getByRole("alert")).toHaveCount(0);
  });

  test("E2E-004: the draft survives a reload", async ({ page }) => {
    await page.goto(URL);
    await expect(page.getByText("starter code", { exact: true })).toBeVisible();
    await setCode(page, `export default function App() { return <b>draft-marker</b>; }`);
    await expect(page.getByText(/Saved|saved locally/)).toBeVisible();
    await page.waitForTimeout(800); // 500 ms autosave debounce
    await page.reload();
    await expect(editor(page)).toContainText("draft-marker");
    await expect(page.getByText("saved locally")).toBeVisible();
  });

  test("E2E-005: reset asks for confirmation, restores the starter, and can be undone", async ({ page }) => {
    await page.goto(URL);
    const starter = (await editor(page).innerText()).slice(0, 30);
    await setCode(page, `export default function App() { return <b>mine</b>; }`);

    await page.getByRole("button", { name: "Reset to starter code" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(editor(page)).toContainText("mine");

    await page.getByRole("button", { name: "Reset to starter code" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Reset/ }).click();
    await expect(editor(page)).toContainText(starter.split("\n")[0]);
    await expect(editor(page)).not.toContainText("mine");

    await editor(page).click();
    await page.keyboard.press("ControlOrMeta+z");
    await expect(editor(page)).toContainText("mine");
  });

  test("E2E-006: user code cannot reach the host page, storage or the API", async ({ page }) => {
    await page.goto(URL);
    await page.evaluate(() => localStorage.setItem("host-secret", "1"));
    const code = `import { useEffect, useState } from 'react';
export default function App() {
  const [out, setOut] = useState({});
  useEffect(() => {
    const r = {};
    try { r.parent = String(window.parent.document.title); } catch (e) { r.parent = 'blocked'; }
    try { r.storage = String(localStorage.getItem('host-secret')); } catch (e) { r.storage = 'blocked'; }
    fetch('/api/solution/${ID}').then((x) => { r.fetch = 'status ' + x.status; setOut({ ...r }); }).catch(() => { r.fetch = 'blocked'; setOut({ ...r }); });
  }, []);
  return <pre id="out">{JSON.stringify(out)}</pre>;
}`;
    await setCode(page, code);
    const out = previewFrame(page).locator("#out");
    await expect(out).toContainText('"parent":"blocked"', { timeout: 15_000 });
    // the sandbox has its own empty storage; it must never see the host's value
    await expect(out).not.toContainText('"storage":"1"');
    await expect(out).toContainText('"fetch":"blocked"');
    expect(await page.evaluate(() => localStorage.getItem("host-secret"))).toBe("1");
  });

  test("E2E-006b: dynamic import() in user code is rejected", async ({ page }) => {
    await page.goto(URL);
    await setCode(page, `export default function App() { import('https://example.com/x.js'); return null; }`);
    await expect(page.getByTestId("output").getByRole("alert")).toContainText("Dynamic import() is not allowed.", { timeout: 15_000 });
  });

  // BUG-05, reproduced: a `while (true) {}` in user code freezes the whole host tab (the editor stops
  // responding), because the sandboxed frame shares the page's renderer. Un-fixme once the sandbox is isolated
  // or the preview has a watchdog.
  test.fixme("E2E-007: an infinite render loop leaves the host usable (BUG-05)", async ({ page }) => {
    await page.goto(URL);
    await setCode(page, `export default function App() { while (true) {} }`);
    await page.waitForTimeout(3500);
    await setCode(page, `export default function App() { return <p>recovered</p>; }`);
    await expect(editor(page)).toContainText("recovered");
    await expect(page.getByRole("tab", { name: "Preview" })).toBeVisible();
  });

  test("E2E-008: AI review (mocked) shows an AI chip and Apply fix edits the editor", async ({ page }) => {
    await page.route("**/api/review", async (route) => {
      if (route.request().method() === "GET") return route.fulfill({ json: { enabled: true } });
      await new Promise((r) => setTimeout(r, 300));
      return route.fulfill({
        json: {
          good: ["Clear structure"],
          issues: [],
          bestPractices: [],
          edits: [{ startLine: 1, endLine: 1, replacement: "// ai-fixed", reason: "demo" }],
        },
      });
    });
    await page.goto(URL);
    await expect(page.getByText("AI review on")).toBeVisible();
    await page.getByRole("button", { name: "Submit" }).click();
    await expect(page.getByText("AI reviewed")).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText("Suggested by the AI reviewer")).toBeVisible();
    await dismissSaveProgressPrompt(page);
    await page.getByRole("button", { name: "Apply fix" }).click();
    await expect(page.getByRole("button", { name: "Fix applied" })).toBeVisible();
    await expect(editor(page)).toContainText("// ai-fixed");
  });

  test("E2E-009: resizing across 1024px keeps the draft and the selected tab", async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(URL);
    await setCode(page, `export default function App() { return <i>resize-marker</i>; }`);
    await page.getByRole("tab", { name: /Solution/ }).click();
    await page.waitForTimeout(800);
    await page.setViewportSize({ width: 800, height: 900 });
    await expect(editor(page)).toContainText("resize-marker");
    await expect(page.getByRole("tab", { name: /Solution/ })).toHaveAttribute("aria-selected", "true");
    await page.setViewportSize({ width: 1400, height: 900 });
    await expect(editor(page)).toContainText("resize-marker");
  });
});
